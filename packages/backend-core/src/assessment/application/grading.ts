import type { Prisma } from '@futuretech/database';
import { notifyStudents } from '../../notifications/application/notify.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import {
  manualProblem,
  percent,
  type QuestionCopy,
  type RubricCriterion,
  isHandMarked,
} from '../domain/marking.js';
import {
  conflict,
  day,
  findWorkAssignment,
  findWorkClass,
  invalid,
  type Json,
  notFound,
  stale,
} from './access.js';

type Row = Prisma.SubmissionGetPayload<{
  include: { enrollment: { include: { student: { select: { id: true; name: true } } } } };
}>;

const view = (s: Row) => ({
  id: s.id,
  studentId: s.enrollment.student.id,
  studentName: s.enrollment.student.name,
  attempt: s.attempt,
  status: s.status,
  late: s.late,
  submittedAt: day(s.submittedAt),
  answers: (s.answers as Record<string, unknown> | null) ?? {},
  text: s.text,
  link: s.link,
  autoScore: s.autoScore,
  manualScores: (s.manualScores as Record<string, number> | null) ?? {},
  score: s.score,
  comment: s.comment,
  published: s.publishedAt !== null,
  version: s.version,
});

const include = {
  enrollment: { include: { student: { select: { id: true, name: true } } } },
} as const;

export async function listSubmissions(ctx: IdentityContext, actor: Actor, assignmentId: string) {
  await findWorkAssignment(ctx.prisma, actor, assignmentId);
  const rows = await ctx.prisma.submission.findMany({
    where: { assignmentId, status: { not: 'IN_PROGRESS' } },
    include,
    orderBy: [{ submittedAt: 'asc' }, { attempt: 'asc' }],
    take: 500,
  });
  return { items: rows.map(view) };
}

/** What the teacher may still award: each essay, or each rubric criterion. */
function limitsOf(assignment: { kind: string; questions: unknown; rubric: unknown }) {
  if (assignment.kind === 'QUIZ') {
    const essays = ((assignment.questions as QuestionCopy[] | null) ?? []).filter((q) =>
      isHandMarked(q.kind),
    );
    return Object.fromEntries(essays.map((q) => [q.id, q.points]));
  }
  return Object.fromEntries(
    ((assignment.rubric as RubricCriterion[] | null) ?? []).map((c) => [c.name, c.max]),
  );
}

export interface GradeInput {
  manualScores: Record<string, number>;
  comment: string | null;
  version: number;
}

export async function gradeSubmission(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: GradeInput,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await tx.submission.findUnique({ where: { id }, include: { assignment: true } });
    if (!found) throw notFound();
    const assignment = await findWorkAssignment(tx, actor, found.assignmentId);
    if (found.status === 'IN_PROGRESS') {
      throw conflict('NOT_SUBMITTED', 'Học viên chưa nộp bài này');
    }
    const problem = manualProblem(limitsOf(assignment), input.manualScores);
    if (problem) throw invalid('INVALID_SCORES', problem);
    const score =
      (found.autoScore ?? 0) + Object.values(input.manualScores).reduce((sum, n) => sum + n, 0);
    const { count } = await tx.submission.updateMany({
      where: { id, version: input.version },
      data: {
        manualScores: input.manualScores as Json,
        score,
        comment: input.comment,
        status: 'GRADED',
        gradedBy: actor.userId,
        gradedAt: new Date(),
        version: { increment: 1 },
      },
    });
    if (count !== 1) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: found.publishedAt ? 'submission.grade_corrected' : 'submission.graded',
      objectType: 'submission',
      objectId: id,
      branchId: assignment.class.branchId,
      data: { from: found.score, to: score },
    });
    return view(await tx.submission.findUniqueOrThrow({ where: { id }, include }));
  });
}

/** Families see a grade only after this. One audit event records how many were released. */
export async function publishGrades(
  ctx: IdentityContext,
  actor: Actor,
  assignmentId: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const assignment = await findWorkAssignment(tx, actor, assignmentId);
    const pending = await tx.submission.findMany({
      where: { assignmentId, status: 'GRADED', publishedAt: null },
      select: { enrollment: { select: { studentId: true } } },
    });
    const { count } = await tx.submission.updateMany({
      where: { assignmentId, status: 'GRADED', publishedAt: null },
      data: { publishedAt: new Date() },
    });
    await notifyStudents(tx, [...new Set(pending.map((s) => s.enrollment.studentId))], {
      kind: 'GRADES_PUBLISHED',
      title: 'Có điểm mới',
      body: `Điểm bài "${assignment.title}" đã được công bố.`,
      dedupeKey: () => `grades:${assignmentId}`,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'grades.published',
      objectType: 'assignment',
      objectId: assignmentId,
      branchId: assignment.class.branchId,
      data: { count },
    });
    return { published: count };
  });
}

/** The best published attempt counts, so a retake never lowers a grade. */
export function bestPublished<T extends { score: number | null; publishedAt: Date | null }>(
  rows: readonly T[],
): T | null {
  const open = rows.filter((r) => r.publishedAt !== null && r.score !== null);
  return open.reduce<T | null>(
    (best, r) => (best === null || r.score! > best.score! ? r : best),
    null,
  );
}

export async function gradebook(ctx: IdentityContext, actor: Actor, classId: string) {
  const klass = await findWorkClass(ctx.prisma, actor, classId);
  const [sessions, chapters, assignments, enrollments] = await Promise.all([
    ctx.prisma.classSession.findMany({
      where: { classId },
      orderBy: { number: 'asc' },
      select: { id: true, number: true },
    }),
    ctx.prisma.chapter.findMany({
      where: { courseId: klass.courseId },
      orderBy: { position: 'asc' },
      select: { id: true, title: true },
    }),
    ctx.prisma.assignment.findMany({
      where: { classId, status: { not: 'DRAFT' } },
      orderBy: { publishedAt: 'asc' },
      select: {
        id: true,
        title: true,
        kind: true,
        status: true,
        maxScore: true,
        chapterId: true,
        sessionId: true,
      },
    }),
    ctx.prisma.enrollment.findMany({
      where: { classId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      include: { student: { select: { id: true, name: true } } },
      orderBy: { student: { name: 'asc' } },
    }),
  ]);
  const subs = await ctx.prisma.submission.findMany({
    where: { assignment: { classId }, status: 'GRADED' },
    select: { assignmentId: true, enrollmentId: true, score: true, publishedAt: true },
  });
  const rows = enrollments.map((e) => {
    const cells = assignments.map((a) => {
      const mine = subs.filter((s) => s.assignmentId === a.id && s.enrollmentId === e.id);
      const best = mine.reduce<(typeof mine)[number] | null>(
        (top, s) => (top === null || s.score! > top.score! ? s : top),
        null,
      );
      return {
        assignmentId: a.id,
        score: best?.score ?? null,
        published: best?.publishedAt != null,
      };
    });
    const published = cells.filter((c) => c.published && c.score !== null);
    const share = (ids: Set<string>) => {
      const counted = published.filter((c) => ids.has(c.assignmentId));
      if (counted.length === 0) return null;
      const earned = counted.reduce((sum, c) => sum + (c.score ?? 0), 0);
      const possible = counted.reduce(
        (sum, c) => sum + (assignments.find((a) => a.id === c.assignmentId)?.maxScore ?? 0),
        0,
      );
      return percent(earned, possible);
    };
    const idsOf = (list: typeof assignments) => new Set(list.map((a) => a.id));
    return {
      enrollmentId: e.id,
      studentId: e.student.id,
      studentName: e.student.name,
      cells,
      averagePercent: share(idsOf(assignments)),
      sessions: sessions
        .filter((session) => assignments.some((a) => a.sessionId === session.id))
        .map((session) => ({
          number: session.number,
          percent: share(idsOf(assignments.filter((a) => a.sessionId === session.id))),
        })),
      chapters: chapters
        .filter((chapter) => assignments.some((a) => a.chapterId === chapter.id))
        .map((chapter) => ({
          title: chapter.title,
          percent: share(idsOf(assignments.filter((a) => a.chapterId === chapter.id))),
        })),
    };
  });
  return { assignments, rows };
}
