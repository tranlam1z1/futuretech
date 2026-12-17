import type { SurveyInput } from '@futuretech/contracts';
import type { Storage } from '../../curriculum/application/storage.js';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { getChild, getOwnProfile } from '../../people/application/portal.js';
import { activeHosts } from '../../teaching/application/hosts.js';
import { isAllowed } from '../../teaching/domain/hosts.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');

/** Lessons already taught, or being taught, in classes the pupil is still enrolled in. */
const taughtTo = (studentId: string) => ({
  status: { in: ['TEACHING' as const, 'COMPLETED' as const] },
  class: {
    enrollments: {
      some: { studentId, status: { in: ['ACTIVE' as const, 'COMPLETED' as const] } },
    },
  },
  lesson: { is: { versionId: { not: null } } },
});

const lessonInclude = {
  lesson: {
    include: {
      version: {
        include: {
          items: {
            orderBy: { position: 'asc' as const },
            include: { resource: { select: { mimeType: true } } },
          },
        },
      },
    },
  },
  class: { select: { name: true } },
};

export async function ownMaterials(ctx: IdentityContext, actor: Actor) {
  const me = await getOwnProfile(ctx, actor);
  const sessions = await ctx.prisma.classSession.findMany({
    where: taughtTo(me.id),
    include: lessonInclude,
    orderBy: { startsAt: 'desc' },
    take: 50,
  });
  return {
    items: sessions.flatMap((s) =>
      s.lesson?.version
        ? [
            {
              sessionId: s.id,
              className: s.class.name,
              number: s.number,
              startsAt: s.startsAt.toISOString(),
              title: s.lesson.version.title,
              parts: s.lesson.version.parts,
              // Slides and teacher notes stay with the teacher: pupils get what they can open.
              entries: s.lesson.version.items
                .filter((i) => i.url || i.resourceId)
                .map((i) => ({
                  id: i.id,
                  kind: i.kind,
                  title: i.title,
                  resourceId: i.resourceId,
                  mimeType: i.resource?.mimeType ?? null,
                })),
            },
          ]
        : [],
    ),
  };
}

/** Records the visit, then hands out the link: a stored URL or a short-lived download. */
export async function openMaterial(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  sessionId: string,
  itemId: string,
) {
  const me = await getOwnProfile(ctx, actor);
  const session = await ctx.prisma.classSession.findFirst({
    where: { AND: [{ id: sessionId }, taughtTo(me.id)] },
    include: {
      lesson: { include: { version: { include: { items: { include: { resource: true } } } } } },
    },
  });
  const item = session?.lesson?.version?.items.find((i) => i.id === itemId);
  if (!item) throw notFound();
  let url: string;
  if (item.resource) {
    if (item.resource.status !== 'READY') throw notFound();
    url = await storage.downloadUrl(item.resource);
  } else if (item.url && /^https:\/\//i.test(item.url)) {
    if (item.kind === 'LINK' && !isAllowed(item.url, await activeHosts(ctx.prisma)))
      throw notFound();
    url = item.url;
  } else {
    throw notFound();
  }
  await ctx.prisma.materialAccess.create({
    data: { studentId: me.id, sessionId, itemTitle: item.title },
  });
  return { url };
}

const BADGES: { code: string; name: string; earned: (s: Stats) => boolean }[] = [
  { code: 'FIRST_CLASS', name: 'Buổi học đầu tiên', earned: (s) => s.attended >= 1 },
  { code: 'TEN_CLASSES', name: 'Chăm chỉ 10 buổi', earned: (s) => s.attended >= 10 },
  { code: 'STREAK_5', name: '5 buổi liên tiếp không vắng', earned: (s) => s.streak >= 5 },
  { code: 'FIRST_PROJECT', name: 'Dự án đầu tay', earned: (s) => s.projects >= 1 },
  { code: 'FIVE_WORKS', name: 'Nộp 5 bài', earned: (s) => s.works >= 5 },
  { code: 'CERTIFIED', name: 'Nhận chứng chỉ', earned: (s) => s.certificates >= 1 },
];
type Stats = {
  attended: number;
  streak: number;
  works: number;
  projects: number;
  certificates: number;
};

async function achievementsOf(ctx: IdentityContext, studentId: string) {
  const [attendance, submissions, certificates] = await Promise.all([
    ctx.prisma.attendance.findMany({
      where: { studentId },
      select: { status: true, session: { select: { startsAt: true } } },
      orderBy: { session: { startsAt: 'asc' } },
    }),
    ctx.prisma.submission.findMany({
      where: { enrollment: { studentId }, submittedAt: { not: null } },
      include: { assignment: { select: { id: true, title: true, kind: true } } },
      orderBy: { submittedAt: 'desc' },
    }),
    ctx.prisma.certificate.findMany({
      where: { enrollment: { studentId }, revokedAt: null },
      include: { enrollment: { include: { class: { include: { course: true } } } } },
      orderBy: { issuedAt: 'desc' },
    }),
  ]);
  let attended = 0;
  let run = 0;
  let streak = 0;
  for (const row of attendance) {
    // A booked makeup that has not happened yet is neither.
    if (row.status === 'EXPECTED') continue;
    const came = row.status === 'PRESENT' || row.status === 'LATE';
    if (came) attended += 1;
    run = came ? run + 1 : 0;
    streak = Math.max(streak, run);
  }
  // Several attempts at one assignment count once.
  const byAssignment = new Map<string, (typeof submissions)[number]>();
  for (const s of submissions) {
    if (!byAssignment.has(s.assignmentId)) byAssignment.set(s.assignmentId, s);
  }
  const works = [...byAssignment.values()];
  const projects = works.filter((w) => w.assignment.kind === 'PROJECT');
  const stats: Stats = {
    attended,
    streak,
    works: works.length,
    projects: projects.length,
    certificates: certificates.length,
  };
  const points = attended * 10 + works.length * 20 + certificates.length * 100;
  // Weeks start on Monday, Vietnam time; 1 January 1970 was a Thursday.
  const weekOf = (date: Date) =>
    Math.floor((date.getTime() + 7 * 3600_000 + 3 * 86_400_000) / 604_800_000);
  const weeks = new Set(
    attendance
      .filter((a) => a.status === 'PRESENT' || a.status === 'LATE')
      .map((a) => weekOf(a.session.startsAt)),
  );
  const thisWeek = weekOf(new Date());
  let streakWeeks = 0;
  // A week that is not over yet does not break the run.
  for (let w = weeks.has(thisWeek) ? thisWeek : thisWeek - 1; weeks.has(w); w -= 1)
    streakWeeks += 1;
  const missions = [
    { name: 'Đi học ít nhất một buổi tuần này', done: weeks.has(thisWeek) },
    {
      name: 'Nộp một bài tuần này',
      done: submissions.some((s) => weekOf(s.submittedAt!) === thisWeek),
    },
  ];
  const finished = await ctx.prisma.enrollment.findMany({
    where: { studentId, status: 'COMPLETED' },
    select: { class: { select: { course: { select: { name: true } } } } },
  });
  return {
    completedCourses: [...new Set(finished.map((e) => e.class.course.name))],
    points,
    streakWeeks,
    missions,
    level: Math.floor(points / 200) + 1,
    attended,
    badges: BADGES.filter((b) => b.earned(stats)).map(({ code, name }) => ({ code, name })),
    projects: projects.map((p) => ({
      title: p.assignment.title,
      link: p.link,
      // A score is visible only once the teacher has published it.
      score: p.publishedAt ? p.score : null,
    })),
    certificates: certificates.map((c) => ({
      code: c.code,
      courseName: c.enrollment.class.course.name,
      issuedAt: c.issuedAt.toISOString(),
    })),
  };
}

export async function ownAchievements(ctx: IdentityContext, actor: Actor) {
  return achievementsOf(ctx, (await getOwnProfile(ctx, actor)).id);
}

export async function childAchievements(ctx: IdentityContext, actor: Actor, id: string) {
  return achievementsOf(ctx, (await getChild(ctx, actor, id)).id);
}

export async function childFees(ctx: IdentityContext, actor: Actor, id: string) {
  await getChild(ctx, actor, id);
  const rows = await ctx.prisma.contract.findMany({
    where: { studentId: id, status: 'CONFIRMED' },
    include: { receivables: { include: { payments: true }, orderBy: { seq: 'asc' } } },
    orderBy: { number: 'desc' },
  });
  return {
    items: rows.map((c) => ({
      contractNumber: c.number,
      planName: c.planName,
      total: c.total,
      receipts: c.receivables
        .flatMap((r) => r.payments)
        .sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime())
        .map((p) => ({
          number: p.number,
          kind: p.kind,
          method: p.method,
          amount: p.amount,
          receivedAt: p.receivedAt.toISOString(),
        })),
      instalments: c.receivables.map((r) => ({
        seq: r.seq,
        dueDate: r.dueDate.toISOString().slice(0, 10),
        amount: r.amount,
        paid: r.payments.reduce((sum, p) => sum + (p.kind === 'PAYMENT' ? p.amount : -p.amount), 0),
      })),
    })),
  };
}

export async function childRecord(ctx: IdentityContext, actor: Actor, id: string) {
  await getChild(ctx, actor, id);
  const [attendance, work] = await Promise.all([
    ctx.prisma.attendance.findMany({
      where: { studentId: id },
      include: { session: { include: { class: { select: { name: true } } } } },
      orderBy: { session: { startsAt: 'desc' } },
      take: 60,
    }),
    ctx.prisma.submission.findMany({
      where: {
        enrollment: { studentId: id },
        submittedAt: { not: null },
        assignment: { kind: 'PROJECT' },
      },
      include: { assignment: { include: { class: { select: { name: true } } } } },
      orderBy: { submittedAt: 'desc' },
      take: 30,
    }),
  ]);
  return {
    attendance: attendance.map((a) => ({
      className: a.session.class.name,
      number: a.session.number,
      startsAt: a.session.startsAt.toISOString(),
      status: a.status,
    })),
    work: work.map((w) => ({
      title: w.assignment.title,
      className: w.assignment.class.name,
      submittedAt: w.submittedAt!.toISOString(),
      link: w.link,
      text: w.text,
      late: w.late,
    })),
  };
}

/** A parent's rating of the term, and whether the child wants to go on. */
export async function submitSurvey(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: SurveyInput,
) {
  await getChild(ctx, actor, id);
  const student = await ctx.prisma.student.findUniqueOrThrow({ where: { id } });
  const since = new Date(Date.now() - 24 * 3600_000);
  const recent = await ctx.prisma.surveyResponse.findFirst({
    where: { studentId: id, userId: actor.userId, createdAt: { gte: since } },
  });
  if (recent) {
    throw new DomainError('conflict', 'ALREADY_SENT', 'Bạn đã gửi đánh giá trong 24 giờ qua');
  }
  await ctx.prisma.$transaction(async (tx) => {
    await tx.surveyResponse.create({
      data: { ...input, studentId: id, branchId: student.branchId, userId: actor.userId },
    });
    // Someone has to act on these, so they land in the same queue as complaints.
    if (input.wantsReenroll || input.rating <= 2) {
      await tx.ticket.create({
        data: {
          branchId: student.branchId,
          studentId: id,
          subject: input.wantsReenroll ? 'Đăng ký học tiếp' : 'Đánh giá thấp từ phụ huynh',
          body: input.comment || `Đánh giá ${input.rating}/5`,
          urgent: input.rating <= 2,
          createdBy: actor.userId,
        },
      });
    }
  });
}

export async function listSurveys(ctx: IdentityContext, actor: Actor) {
  const scope = requireScope(actor, 'support:work');
  const where = scope === 'all' ? {} : { branchId: { in: scope } };
  const answered = (recommend: { gte?: number; lte?: number; not?: null }) =>
    ctx.prisma.surveyResponse.count({ where: { ...where, recommend } });
  const [rows, summary, asked, promoters, detractors] = await Promise.all([
    ctx.prisma.surveyResponse.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 }),
    ctx.prisma.surveyResponse.aggregate({ where, _avg: { rating: true }, _count: true }),
    answered({ not: null }),
    answered({ gte: 9 }),
    answered({ lte: 6 }),
  ]);
  const students = await ctx.prisma.student.findMany({
    where: { id: { in: rows.map((r) => r.studentId) } },
    select: { id: true, name: true },
  });
  return {
    average: summary._avg.rating,
    count: summary._count,
    nps: asked === 0 ? null : Math.round((100 * (promoters - detractors)) / asked),
    items: rows.map((r) => ({
      id: r.id,
      studentName: students.find((s) => s.id === r.studentId)?.name ?? '—',
      rating: r.rating,
      recommend: r.recommend,
      comment: r.comment,
      wantsReenroll: r.wantsReenroll,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}
