import type { Prisma } from '@futuretech/database';
import { notFound, visibleClasses } from '../../academic/application/access.js';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';

const MAX_CLASSES = 200;
const ratio = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

const classInclude = {
  course: { select: { name: true } },
  assignments: {
    where: { status: { in: ['PUBLISHED', 'CLOSED'] } },
    select: { id: true, maxScore: true },
  },
  sessions: { where: { status: 'COMPLETED' }, select: { id: true } },
  enrollments: {
    where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
    include: {
      student: { select: { id: true, name: true } },
      attendance: {
        select: { status: true, session: { select: { startsAt: true, endsAt: true } } },
      },
      submissions: {
        where: { status: { in: ['SUBMITTED', 'GRADED'] } },
        select: { assignmentId: true, status: true, score: true, publishedAt: true },
      },
    },
  },
} satisfies Prisma.SchoolClassInclude;

type ClassRow = Prisma.SchoolClassGetPayload<{ include: typeof classInclude }>;

interface Metrics {
  attended: number;
  counted: number;
  learnedMs: number;
  done: number;
  scoreRatios: number[];
}

function metricsOf(klass: ClassRow, enrollment: ClassRow['enrollments'][number]): Metrics {
  const counted = enrollment.attendance.filter((a) => a.status !== 'EXPECTED');
  const maxOf = new Map(klass.assignments.map((a) => [a.id, a.maxScore]));
  const done = new Set(
    enrollment.submissions.filter((s) => maxOf.has(s.assignmentId)).map((s) => s.assignmentId),
  );
  // Best published score per assignment; unpublished marks are not the family's to see yet.
  const best = new Map<string, number>();
  for (const s of enrollment.submissions) {
    const max = maxOf.get(s.assignmentId);
    if (!max || s.score === null || !s.publishedAt) continue;
    best.set(s.assignmentId, Math.max(best.get(s.assignmentId) ?? 0, s.score / max));
  }
  const present = counted.filter((a) => a.status === 'PRESENT' || a.status === 'LATE');
  return {
    attended: present.length,
    // Scheduled length of the sessions attended: self-study time is not recorded.
    learnedMs: present.reduce(
      (total, a) => total + (a.session.endsAt.getTime() - a.session.startsAt.getTime()),
      0,
    ),
    counted: counted.length,
    done: done.size,
    scoreRatios: [...best.values()],
  };
}

const hours = (ms: number) => Math.round(ms / 360_000) / 10;

const average = (values: readonly number[]): number | null =>
  values.length
    ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 1000) / 10
    : null;

export async function progressByClass(
  ctx: IdentityContext,
  actor: Actor,
  filter: { branchId?: string; courseId?: string },
) {
  const where: Prisma.SchoolClassWhereInput = {
    AND: [
      visibleClasses(actor),
      filter.branchId ? { branchId: filter.branchId } : {},
      filter.courseId ? { courseId: filter.courseId } : {},
    ],
  };
  const classes = await ctx.prisma.schoolClass.findMany({
    where,
    include: classInclude,
    orderBy: [{ name: 'asc' }],
    take: MAX_CLASSES,
  });
  return {
    items: classes.map((klass) => {
      const per = klass.enrollments.map((e) => metricsOf(klass, e));
      const sum = (pick: (m: Metrics) => number) => per.reduce((total, m) => total + pick(m), 0);
      return {
        classId: klass.id,
        className: klass.name,
        courseName: klass.course.name,
        students: klass.enrollments.length,
        sessionsHeld: klass.sessions.length,
        assignments: klass.assignments.length,
        attendanceRate: ratio(
          sum((m) => m.attended),
          sum((m) => m.counted),
        ),
        completionRate: ratio(
          sum((m) => m.done),
          klass.assignments.length * per.length,
        ),
        averageScore: average(per.flatMap((m) => m.scoreRatios)),
        learnedHours: hours(sum((m) => m.learnedMs)),
      };
    }),
  };
}

export async function progressOfClass(ctx: IdentityContext, actor: Actor, classId: string) {
  const klass = await ctx.prisma.schoolClass.findFirst({
    where: { AND: [{ id: classId }, visibleClasses(actor)] },
    include: classInclude,
  });
  if (!klass) throw notFound();
  return {
    classId: klass.id,
    className: klass.name,
    sessionsHeld: klass.sessions.length,
    assignments: klass.assignments.length,
    students: klass.enrollments
      .map((e) => {
        const m = metricsOf(klass, e);
        return {
          studentId: e.student.id,
          name: e.student.name,
          attendanceRate: ratio(m.attended, m.counted),
          completed: m.done,
          completionRate: ratio(m.done, klass.assignments.length),
          averageScore: average(m.scoreRatios),
          learnedHours: hours(m.learnedMs),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  };
}
