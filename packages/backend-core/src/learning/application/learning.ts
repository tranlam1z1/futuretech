import { randomBytes } from 'node:crypto';
import type {
  AdvanceRoundInput,
  CompetitionInput,
  EntryInput,
  RubricTemplateInput,
} from '@futuretech/contracts';
import { visibleClasses } from '../../academic/application/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import { getChild, getOwnProfile } from '../../people/application/portal.js';
import { maskName, ranking } from '../domain/results.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

const CODE_DAYS = 14;

/** Courses that fit the child's age, whose prerequisite is done, and not yet taken. */
async function suggestionsFor(ctx: IdentityContext, studentId: string) {
  const student = await ctx.prisma.student.findUniqueOrThrow({ where: { id: studentId } });
  const age = new Date().getUTCFullYear() - student.birthDate.getUTCFullYear();
  const enrollments = await ctx.prisma.enrollment.findMany({
    where: { studentId },
    include: { class: { select: { courseId: true } } },
  });
  const taken = enrollments.filter((e) => e.status !== 'DROPPED').map((e) => e.class.courseId);
  const completed = enrollments
    .filter((e) => e.status === 'COMPLETED')
    .map((e) => e.class.courseId);
  const courses = await ctx.prisma.course.findMany({
    where: {
      active: true,
      id: { notIn: taken },
      ageMin: { lte: age },
      ageMax: { gte: age },
      OR: [{ prerequisiteId: null }, { prerequisiteId: { in: completed } }],
    },
    include: { program: { select: { name: true } } },
    orderBy: [{ level: 'asc' }, { code: 'asc' }],
    take: 6,
  });
  return {
    items: courses.map((c) => ({
      id: c.id,
      name: c.name,
      programName: c.program.name,
      level: c.level,
    })),
  };
}

export async function ownSuggestions(ctx: IdentityContext, actor: Actor) {
  return suggestionsFor(ctx, (await getOwnProfile(ctx, actor)).id);
}

export async function childSuggestions(ctx: IdentityContext, actor: Actor, id: string) {
  return suggestionsFor(ctx, (await getChild(ctx, actor, id)).id);
}

/** One tap: asks the branch to enrol the child. Staff check seats and fees first. */
export async function requestReenrollment(
  ctx: IdentityContext,
  actor: Actor,
  childId: string,
  courseId: string,
) {
  await getChild(ctx, actor, childId);
  const course = (await suggestionsFor(ctx, childId)).items.find((c) => c.id === courseId);
  if (!course) throw invalid('Khóa học không còn phù hợp để đăng ký');
  const student = await ctx.prisma.student.findUniqueOrThrow({ where: { id: childId } });
  const subject = `Đăng ký học tiếp: ${course.name}`;
  const pending = await ctx.prisma.ticket.findFirst({
    where: { studentId: childId, subject, status: { in: ['OPEN', 'IN_PROGRESS'] } },
  });
  if (pending) return;
  await ctx.prisma.ticket.create({
    data: {
      branchId: student.branchId,
      studentId: childId,
      subject,
      body: `Phụ huynh muốn đăng ký cho ${student.name} học ${course.programName} · ${course.name}.`,
      createdBy: actor.userId,
    },
  });
}

async function managedClass(ctx: IdentityContext, actor: Actor, classId: string) {
  requireScope(actor, 'assessment:work');
  const row = await ctx.prisma.schoolClass.findFirst({
    where: { AND: [{ id: classId, active: true }, visibleClasses(actor)] },
  });
  if (!row) throw notFound();
  return row;
}

/** A new code replaces the old one, so a leaked code can be withdrawn. */
export async function createJoinCode(ctx: IdentityContext, actor: Actor, classId: string) {
  await managedClass(ctx, actor, classId);
  const data = {
    code: randomBytes(4).toString('hex').toUpperCase(),
    expiresAt: new Date(Date.now() + CODE_DAYS * 24 * 3600_000),
  };
  await ctx.prisma.classJoinCode.upsert({
    where: { classId },
    create: { classId, ...data },
    update: data,
  });
  return { code: data.code, expiresAt: data.expiresAt.toISOString() };
}

/** The request lands in the branch's queue: staff check seats and fees, then enrol. */
export async function joinByCode(ctx: IdentityContext, actor: Actor, code: string) {
  const me = await getOwnProfile(ctx, actor);
  const found = await ctx.prisma.classJoinCode.findUnique({ where: { code: code.toUpperCase() } });
  const target =
    found && found.expiresAt > new Date()
      ? await ctx.prisma.schoolClass.findFirst({ where: { id: found.classId, active: true } })
      : null;
  if (!target) throw invalid('Mã lớp không đúng hoặc đã hết hạn');
  const subject = `Xin vào lớp ${target.code}`;
  const pending = await ctx.prisma.ticket.findFirst({
    where: { studentId: me.id, subject, status: { in: ['OPEN', 'IN_PROGRESS'] } },
  });
  if (pending) return;
  await ctx.prisma.ticket.create({
    data: {
      branchId: target.branchId,
      studentId: me.id,
      subject,
      body: `Học viên ${me.name} dùng mã lớp để xin vào ${target.name}.`,
      createdBy: actor.userId,
    },
  });
}

export async function listRubrics(ctx: IdentityContext, actor: Actor, courseId: string) {
  requireScope(actor, 'assessment:work');
  const rows = await ctx.prisma.rubricTemplate.findMany({
    where: { courseId },
    orderBy: { name: 'asc' },
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      version: r.version,
      criteria: r.criteria as RubricTemplateInput['criteria'],
    })),
  };
}

export async function saveRubric(
  ctx: IdentityContext,
  actor: Actor,
  courseId: string,
  input: RubricTemplateInput,
) {
  requireScope(actor, 'assessment:work');
  // Only someone with a class of this course, or who runs the branch, writes its templates.
  const taught = await ctx.prisma.schoolClass.findFirst({
    where: { AND: [{ courseId }, visibleClasses(actor)] },
  });
  if (!taught) throw notFound();
  await ctx.prisma.rubricTemplate.upsert({
    where: { courseId_name: { courseId, name: input.name } },
    create: { courseId, name: input.name, criteria: input.criteria },
    update: { criteria: input.criteria, version: { increment: 1 } },
  });
  return listRubrics(ctx, actor, courseId);
}

const isJudge = (actor: Actor) => branchScope(actor.grants, 'classes:manage') === 'all';

export async function listCompetitions(ctx: IdentityContext, actor: Actor) {
  const judge = isJudge(actor);
  const me = await ctx.prisma.student.findFirst({
    where: { userId: actor.userId, active: true },
    select: { id: true },
  });
  if (!judge && !me) throw notFound();
  const rows = await ctx.prisma.competition.findMany({
    where: judge ? {} : { published: true },
    include: { entries: true },
    orderBy: { startsAt: 'desc' },
    take: 50,
  });
  const names = judge
    ? await ctx.prisma.student.findMany({
        where: { id: { in: rows.flatMap((r) => r.entries.map((e) => e.studentId)) } },
        select: { id: true, name: true },
      })
    : [];
  return {
    items: rows.map((r) => {
      const mine = r.entries.find((e) => e.studentId === me?.id);
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
        published: r.published,
        resultsPublic: r.resultsPublic,
        round: r.round,
        mine: mine
          ? { link: mine.link, note: mine.note, score: mine.score, round: mine.round }
          : null,
        // Other children's work is for judges only.
        entries: judge
          ? r.entries
              .map((e) => ({
                id: e.id,
                studentName: names.find((n) => n.id === e.studentId)?.name ?? '—',
                link: e.link,
                note: e.note,
                score: e.score,
                round: e.round,
              }))
              .sort((a, b) => b.round - a.round || (b.score ?? -1) - (a.score ?? -1))
          : [],
      };
    }),
  };
}

export async function saveCompetition(
  ctx: IdentityContext,
  actor: Actor,
  input: CompetitionInput,
  meta: RequestMeta,
  id?: string,
) {
  if (!isJudge(actor)) throw notFound();
  const data = { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) };
  if (data.endsAt <= data.startsAt) throw invalid('Kết thúc phải sau bắt đầu');
  if (data.resultsPublic && data.endsAt > new Date()) {
    throw invalid('Chỉ công bố kết quả sau khi cuộc thi kết thúc');
  }
  await ctx.prisma.$transaction(async (tx) => {
    if (id && !(await tx.competition.findUnique({ where: { id } }))) throw notFound();
    const row = id
      ? await tx.competition.update({ where: { id }, data })
      : await tx.competition.create({ data });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'learning.competition_saved',
      objectType: 'competition',
      objectId: row.id,
    });
  });
  return listCompetitions(ctx, actor);
}

export async function submitEntry(
  ctx: IdentityContext,
  actor: Actor,
  competitionId: string,
  input: EntryInput,
) {
  const me = await getOwnProfile(ctx, actor);
  const now = new Date();
  const open = await ctx.prisma.competition.findFirst({
    where: { id: competitionId, published: true, startsAt: { lte: now }, endsAt: { gt: now } },
  });
  if (!open) throw invalid('Cuộc thi chưa mở hoặc đã đóng');
  if (!input.link && !input.note) throw invalid('Nhập liên kết hoặc mô tả sản phẩm');
  if (open.round > 1) {
    const mine = await ctx.prisma.competitionEntry.findUnique({
      where: { competitionId_studentId: { competitionId, studentId: me.id } },
    });
    if (mine?.round !== open.round) throw invalid('Bạn không có tên trong vòng thi này');
  }
  await ctx.prisma.competitionEntry.upsert({
    where: { competitionId_studentId: { competitionId, studentId: me.id } },
    create: { competitionId, studentId: me.id, round: open.round, ...input },
    // A changed entry has to be scored again.
    update: { ...input, submittedAt: now, score: null },
  });
  return listCompetitions(ctx, actor);
}

export async function scoreEntry(
  ctx: IdentityContext,
  actor: Actor,
  entryId: string,
  score: number,
) {
  if (!isJudge(actor)) throw notFound();
  const entry = await ctx.prisma.competitionEntry.findUnique({
    where: { id: entryId },
    include: { competition: { select: { round: true } } },
  });
  if (!entry) throw notFound();
  if (entry.round !== entry.competition.round) throw invalid('Bài này đã dừng ở vòng trước');
  await ctx.prisma.competitionEntry.update({ where: { id: entryId }, data: { score } });
  return listCompetitions(ctx, actor);
}

/** Closes the current round: the chosen entries go on, the others keep their last score. */
export async function advanceRound(
  ctx: IdentityContext,
  actor: Actor,
  competitionId: string,
  input: AdvanceRoundInput,
  meta: RequestMeta,
) {
  if (!isJudge(actor)) throw notFound();
  const endsAt = new Date(input.endsAt);
  if (endsAt <= new Date()) throw invalid('Hạn vòng mới phải ở tương lai');
  await ctx.prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM competitions WHERE id = ${competitionId}::uuid FOR UPDATE`;
    const competition = await tx.competition.findUnique({ where: { id: competitionId } });
    if (!competition) throw notFound();
    if (competition.endsAt > new Date()) throw invalid('Vòng hiện tại chưa kết thúc');
    const chosen = await tx.competitionEntry.findMany({
      where: {
        id: { in: input.entryIds },
        competitionId,
        round: competition.round,
        score: { not: null },
      },
    });
    if (chosen.length !== new Set(input.entryIds).size) {
      throw invalid('Chỉ chọn bài đã chấm của vòng hiện tại');
    }
    for (const entry of chosen) {
      await tx.competitionEntry.update({
        where: { id: entry.id },
        data: {
          round: competition.round + 1,
          pastScores: [...entry.pastScores, entry.score!],
          score: null,
        },
      });
    }
    await tx.competition.update({
      where: { id: competitionId },
      data: { round: competition.round + 1, endsAt, resultsPublic: false },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'learning.competition_advanced',
      objectType: 'competition',
      objectId: competitionId,
    });
  });
  return listCompetitions(ctx, actor);
}

/** For the website. Drafts stay hidden; results only once a judge publishes them. */
export async function publicCompetitions(ctx: IdentityContext) {
  const rows = await ctx.prisma.competition.findMany({
    where: { published: true },
    include: { entries: true },
    orderBy: { startsAt: 'desc' },
    take: 20,
  });
  const shown = rows.filter((r) => r.resultsPublic).flatMap((r) => r.entries);
  const students = await ctx.prisma.student.findMany({
    where: { id: { in: shown.map((e) => e.studentId) } },
    select: { id: true, name: true },
  });
  const nameOf = (id: string) => maskName(students.find((s) => s.id === id)?.name ?? '');
  return {
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      startsAt: r.startsAt.toISOString(),
      endsAt: r.endsAt.toISOString(),
      round: r.round,
      results: r.resultsPublic
        ? ranking(r.entries)
            .slice(0, 100)
            .map((row) => ({
              rank: row.rank,
              name: nameOf(row.entry.studentId),
              round: row.entry.round,
              score: row.score,
            }))
        : [],
    })),
  };
}
