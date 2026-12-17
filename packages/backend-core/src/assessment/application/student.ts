import { createHash } from 'node:crypto';
import type { Prisma } from '@futuretech/database';
import type { Db, IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { hostOf } from '../../teaching/domain/hosts.js';
import { isLate, markQuiz, type QuestionCopy, type RubricCriterion } from '../domain/marking.js';
import { conflict, day, invalid, lockEnrollment, type Json, notFound } from './access.js';

/** Enrollments that may open work: running ones, and finished ones to look back. */
const OPEN = ['ACTIVE', 'COMPLETED'] as const;

async function studentOf(db: Db, actor: Actor) {
  const student = await db.student.findFirst({ where: { userId: actor.userId, active: true } });
  if (!student) throw notFound();
  return student;
}

/** The enrollment of this student in the assignment's class: the only way in to an assignment. */
async function enrollmentFor(db: Db, studentId: string, assignmentId: string) {
  const assignment = await db.assignment.findFirst({
    where: {
      id: assignmentId,
      status: { in: ['PUBLISHED', 'CLOSED'] },
      class: { enrollments: { some: { studentId, status: { in: [...OPEN] } } } },
    },
  });
  if (!assignment) throw notFound();
  const enrollment = await db.enrollment.findFirstOrThrow({
    where: { studentId, classId: assignment.classId, status: { in: [...OPEN] } },
  });
  return { assignment, enrollment };
}

type SubRow = Prisma.SubmissionGetPayload<object>;

/** The score and comment are shown only once published; the answer key is never shown. */
const mine = (s: SubRow) => ({
  id: s.id,
  attempt: s.attempt,
  status: s.status,
  late: s.late,
  startedAt: day(s.startedAt),
  submittedAt: day(s.submittedAt),
  text: s.text,
  link: s.link,
  answers: (s.answers as Record<string, unknown> | null) ?? {},
  graded: s.publishedAt !== null,
  score: s.publishedAt ? s.score : null,
  comment: s.publishedAt ? s.comment : null,
});

export async function listOwnAssignments(ctx: IdentityContext, actor: Actor) {
  const student = await studentOf(ctx.prisma, actor);
  const rows = await ctx.prisma.assignment.findMany({
    where: {
      status: { in: ['PUBLISHED', 'CLOSED'] },
      class: { enrollments: { some: { studentId: student.id, status: { in: [...OPEN] } } } },
    },
    include: {
      class: { select: { name: true } },
      submissions: { where: { enrollment: { studentId: student.id } } },
    },
    orderBy: { publishedAt: 'desc' },
    take: 200,
  });
  return {
    items: rows.map((a) => {
      const done = a.submissions.filter((s) => s.status !== 'IN_PROGRESS');
      return {
        id: a.id,
        className: a.class.name,
        kind: a.kind,
        title: a.title,
        status: a.status,
        dueAt: day(a.dueAt),
        maxScore: a.maxScore,
        attemptsUsed: a.submissions.length,
        maxAttempts: a.maxAttempts,
        inProgress: a.submissions.some((s) => s.status === 'IN_PROGRESS'),
        submitted: done.length > 0,
        bestScore: done.reduce<number | null>(
          (best, s) =>
            s.publishedAt && s.score !== null && (best === null || s.score > best) ? s.score : best,
          null,
        ),
      };
    }),
  };
}

const mixed = (options: readonly string[], seed: string): string[] => {
  const rank = (value: string) => createHash('sha256').update(`${seed}:${value}`).digest('hex');
  return [...options].sort((a, b) => rank(a).localeCompare(rank(b)));
};

/** Question text and choices only: never the key, and never before the attempt has started. */
function shown(assignment: Prisma.AssignmentGetPayload<object>, attempt: SubRow | undefined) {
  if (assignment.kind !== 'QUIZ' || !attempt) return [];
  const byId = new Map(
    ((assignment.questions as QuestionCopy[] | null) ?? []).map((q) => [q.id, q]),
  );
  return attempt.order.flatMap((id) => {
    const q = byId.get(id);
    return q
      ? [
          {
            id: q.id,
            kind: q.kind,
            prompt: q.prompt,
            // Stored order is the key: mix it, the same way every time for this attempt.
            options: q.kind === 'ORDERING' ? mixed(q.options, attempt.id) : q.options,
            points: q.points,
          },
        ]
      : [];
  });
}

export async function getOwnAssignment(ctx: IdentityContext, actor: Actor, id: string) {
  const student = await studentOf(ctx.prisma, actor);
  const { assignment, enrollment } = await enrollmentFor(ctx.prisma, student.id, id);
  const attempts = await ctx.prisma.submission.findMany({
    where: { assignmentId: id, enrollmentId: enrollment.id },
    orderBy: { attempt: 'asc' },
  });
  const running = attempts.find((s) => s.status === 'IN_PROGRESS');
  return {
    id: assignment.id,
    kind: assignment.kind,
    title: assignment.title,
    instructions: assignment.instructions,
    status: assignment.status,
    dueAt: day(assignment.dueAt),
    timeLimitMin: assignment.timeLimitMin,
    maxAttempts: assignment.maxAttempts,
    maxScore: assignment.maxScore,
    rubric: ((assignment.rubric as RubricCriterion[] | null) ?? []).map((c) => ({
      name: c.name,
      max: c.max,
    })),
    questions: shown(assignment, running),
    attempts: attempts.map(mine),
  };
}

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** Starts a quiz attempt, or resumes the running one: the clock does not restart. */
export async function startAttempt(ctx: IdentityContext, actor: Actor, assignmentId: string) {
  const student = await studentOf(ctx.prisma, actor);
  await ctx.prisma.$transaction(async (tx) => {
    const { assignment, enrollment } = await enrollmentFor(tx, student.id, assignmentId);
    if (assignment.kind !== 'QUIZ') throw invalid('NOT_A_QUIZ', 'Bài này không cần bấm bắt đầu');
    if (enrollment.status !== 'ACTIVE')
      throw conflict('NOT_ACTIVE', 'Ghi danh này không còn hoạt động');
    if (assignment.status !== 'PUBLISHED') throw conflict('CLOSED', 'Bài đã đóng');
    await lockEnrollment(tx, enrollment.id);
    const attempts = await tx.submission.findMany({
      where: { assignmentId, enrollmentId: enrollment.id },
      select: { status: true, attempt: true },
    });
    if (attempts.some((s) => s.status === 'IN_PROGRESS')) return;
    if (attempts.length >= assignment.maxAttempts) {
      throw conflict('ATTEMPTS_EXHAUSTED', 'Em đã dùng hết số lần làm bài');
    }
    const ids = ((assignment.questions as QuestionCopy[] | null) ?? []).map((q) => q.id);
    await tx.submission.create({
      data: {
        assignmentId,
        enrollmentId: enrollment.id,
        attempt: attempts.length + 1,
        order: assignment.shuffle ? shuffled(ids) : ids,
      },
    });
  });
  return getOwnAssignment(ctx, actor, assignmentId);
}

export interface SubmitInput {
  answers?: Record<string, unknown>;
  text?: string | null;
  link?: string | null;
}

/** Hands in work. A late quiz or project is kept and flagged, never dropped. */
export async function submitWork(
  ctx: IdentityContext,
  actor: Actor,
  assignmentId: string,
  input: SubmitInput,
) {
  const student = await studentOf(ctx.prisma, actor);
  await ctx.prisma.$transaction(async (tx) => {
    const { assignment, enrollment } = await enrollmentFor(tx, student.id, assignmentId);
    if (enrollment.status !== 'ACTIVE')
      throw conflict('NOT_ACTIVE', 'Ghi danh này không còn hoạt động');
    await lockEnrollment(tx, enrollment.id);
    const now = new Date();
    if (assignment.kind === 'QUIZ') return submitQuiz(tx, assignment, enrollment.id, input, now);
    return submitProject(tx, assignment, enrollment.id, input, now);
  });
  return getOwnAssignment(ctx, actor, assignmentId);
}

type Assignment = Prisma.AssignmentGetPayload<object>;

async function submitQuiz(
  db: Db,
  a: Assignment,
  enrollmentId: string,
  input: SubmitInput,
  now: Date,
) {
  const running = await db.submission.findFirst({
    where: { assignmentId: a.id, enrollmentId, status: 'IN_PROGRESS' },
  });
  if (!running) throw conflict('NOT_STARTED', 'Em chưa bắt đầu bài này');
  const questions = (a.questions as QuestionCopy[] | null) ?? [];
  const answers = input.answers ?? {};
  const known = new Set(questions.map((q) => q.id));
  if (Object.keys(answers).some((id) => !known.has(id))) {
    throw invalid('INVALID_ANSWERS', 'Có câu trả lời không thuộc bài này');
  }
  const { auto, needsHand } = markQuiz(questions, answers);
  const late =
    a.status === 'CLOSED' ||
    isLate({ now, dueAt: a.dueAt, startedAt: running.startedAt, timeLimitMin: a.timeLimitMin });
  await db.submission.update({
    where: { id: running.id },
    data: {
      answers: answers as Json,
      submittedAt: now,
      late,
      autoScore: auto,
      status: needsHand ? 'SUBMITTED' : 'GRADED',
      ...(needsHand ? {} : { score: auto, gradedAt: now }),
      version: { increment: 1 },
    },
  });
}

async function submitProject(
  db: Db,
  a: Assignment,
  enrollmentId: string,
  input: SubmitInput,
  now: Date,
) {
  if (a.status !== 'PUBLISHED') throw conflict('CLOSED', 'Bài đã đóng');
  const text = input.text?.trim() || null;
  const link = input.link?.trim() || null;
  if (!text && !link) throw invalid('EMPTY_SUBMISSION', 'Hãy nhập nội dung hoặc dán liên kết');
  if (link && hostOf(link) === null) {
    throw invalid('INVALID_LINK', 'Liên kết phải bắt đầu bằng https:// và là tên miền hợp lệ');
  }
  const used = await db.submission.count({ where: { assignmentId: a.id, enrollmentId } });
  if (used >= a.maxAttempts) throw conflict('ATTEMPTS_EXHAUSTED', 'Em đã dùng hết số lần nộp');
  await db.submission.create({
    data: {
      assignmentId: a.id,
      enrollmentId,
      attempt: used + 1,
      status: 'SUBMITTED',
      text,
      link,
      submittedAt: now,
      late: a.dueAt !== null && now > a.dueAt,
    },
  });
}

/** Published grades and comments of one child: the parent portal and the student portal. */
export async function publishedGrades(db: Db, studentId: string) {
  const rows = await db.submission.findMany({
    where: { publishedAt: { not: null }, enrollment: { studentId } },
    include: {
      assignment: {
        select: { title: true, kind: true, maxScore: true, class: { select: { name: true } } },
      },
    },
    orderBy: { publishedAt: 'desc' },
    take: 200,
  });
  return {
    items: rows.map((s) => ({
      id: s.id,
      className: s.assignment.class.name,
      title: s.assignment.title,
      kind: s.assignment.kind,
      attempt: s.attempt,
      score: s.score ?? 0,
      maxScore: s.assignment.maxScore,
      comment: s.comment,
      publishedAt: day(s.publishedAt) ?? '',
    })),
  };
}

export async function ownGrades(ctx: IdentityContext, actor: Actor) {
  return publishedGrades(ctx.prisma, (await studentOf(ctx.prisma, actor)).id);
}
