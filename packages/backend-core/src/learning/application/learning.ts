import { randomBytes } from 'node:crypto';
import type { CompetitionInput, EntryInput, RubricTemplateInput } from '@futuretech/contracts';
import { visibleClasses } from '../../academic/application/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope } from '../../identity/domain/access.js';
import { DomainError } from '../../identity/domain/errors.js';
import { getChild, getOwnProfile } from '../../people/application/portal.js';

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
    items: courses.map((c) => ({ name: c.name, programName: c.program.name, level: c.level })),
  };
}

export async function ownSuggestions(ctx: IdentityContext, actor: Actor) {
  return suggestionsFor(ctx, (await getOwnProfile(ctx, actor)).id);
}

export async function childSuggestions(ctx: IdentityContext, actor: Actor, id: string) {
  return suggestionsFor(ctx, (await getChild(ctx, actor, id)).id);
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
        mine: mine ? { link: mine.link, note: mine.note, score: mine.score } : null,
        // Other children's work is for judges only.
        entries: judge
          ? r.entries
              .map((e) => ({
                id: e.id,
                studentName: names.find((n) => n.id === e.studentId)?.name ?? '—',
                link: e.link,
                note: e.note,
                score: e.score,
              }))
              .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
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
  await ctx.prisma.competitionEntry.upsert({
    where: { competitionId_studentId: { competitionId, studentId: me.id } },
    create: { competitionId, studentId: me.id, ...input },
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
  const { count } = await ctx.prisma.competitionEntry.updateMany({
    where: { id: entryId },
    data: { score },
  });
  if (count === 0) throw notFound();
  return listCompetitions(ctx, actor);
}
