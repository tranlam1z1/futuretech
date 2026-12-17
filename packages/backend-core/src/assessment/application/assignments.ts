import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import {
  type QuestionCopy,
  quizMax,
  type RubricCriterion,
  SAMPLE_RUBRIC,
} from '../domain/marking.js';
import {
  conflict,
  day,
  findWorkAssignment,
  findWorkClass,
  invalid,
  type Json,
  stale,
} from './access.js';

export interface AssignmentInput {
  kind: 'QUIZ' | 'PROJECT';
  chapterId: string | null;
  sessionId: string | null;
  title: string;
  instructions: string | null;
  dueAt: string | null;
  timeLimitMin: number | null;
  maxAttempts: number;
  shuffle: boolean;
  questionIds: string[];
  rubric: RubricCriterion[] | null;
}

const rubricOf = (value: unknown): RubricCriterion[] | null =>
  Array.isArray(value) && value.length > 0 ? (value as RubricCriterion[]) : null;

type Row = Prisma.AssignmentGetPayload<object>;

const view = (a: Row, counts?: { submitted: number; graded: number }) => ({
  id: a.id,
  classId: a.classId,
  kind: a.kind,
  chapterId: a.chapterId,
  sessionId: a.sessionId,
  title: a.title,
  instructions: a.instructions,
  dueAt: day(a.dueAt),
  status: a.status,
  timeLimitMin: a.timeLimitMin,
  maxAttempts: a.maxAttempts,
  shuffle: a.shuffle,
  questionIds: a.questionIds,
  questions: (a.questions as unknown as QuestionCopy[] | null) ?? [],
  rubric: rubricOf(a.rubric),
  maxScore: a.maxScore,
  version: a.version,
  submitted: counts?.submitted ?? 0,
  graded: counts?.graded ?? 0,
});

/** What each kind may and may not carry, and that chosen questions belong to the class's course. */
async function check(db: Db, courseId: string, classId: string, input: AssignmentInput) {
  const quiz = input.kind === 'QUIZ';
  if (!quiz && (input.timeLimitMin !== null || input.questionIds.length > 0 || input.shuffle)) {
    throw invalid('INVALID_ASSIGNMENT', 'Bài dự án không có thời gian, câu hỏi hay xáo trộn');
  }
  if (quiz && input.rubric)
    throw invalid('INVALID_ASSIGNMENT', 'Bài trắc nghiệm không dùng rubric');
  if (new Set(input.questionIds).size !== input.questionIds.length) {
    throw invalid('INVALID_ASSIGNMENT', 'Câu hỏi bị chọn trùng');
  }
  if (input.rubric) {
    const names = input.rubric.map((c) => c.name.trim().toLowerCase());
    if (new Set(names).size !== names.length)
      throw invalid('INVALID_RUBRIC', 'Tiêu chí bị trùng tên');
  }
  if (
    input.chapterId &&
    !(await db.chapter.findFirst({ where: { id: input.chapterId, courseId } }))
  ) {
    throw invalid('INVALID_ASSIGNMENT', 'Chương không thuộc khóa học của lớp');
  }
  if (
    input.sessionId &&
    !(await db.classSession.findFirst({ where: { id: input.sessionId, classId } }))
  ) {
    throw invalid('INVALID_ASSIGNMENT', 'Buổi học không thuộc lớp này');
  }
  if (input.questionIds.length > 0) {
    const found = await db.question.count({
      where: { id: { in: input.questionIds }, courseId, active: true },
    });
    if (found !== input.questionIds.length) {
      throw invalid(
        'INVALID_QUESTIONS',
        'Có câu hỏi không thuộc khóa học của lớp hoặc đã ngừng dùng',
      );
    }
  }
}

const data = (input: AssignmentInput) => ({
  kind: input.kind,
  chapterId: input.chapterId,
  sessionId: input.sessionId,
  title: input.title,
  instructions: input.instructions,
  dueAt: input.dueAt ? new Date(input.dueAt) : null,
  timeLimitMin: input.timeLimitMin,
  maxAttempts: input.maxAttempts,
  shuffle: input.shuffle,
  questionIds: input.questionIds,
  // An empty list means "none": Prisma has no JSON null here, and publishing falls back to the sample.
  rubric: (input.rubric ?? []) as unknown as Json,
});

export async function createAssignment(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  input: AssignmentInput,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const klass = await findWorkClass(tx, actor, classId);
    await check(tx, klass.courseId, classId, input);
    const row = await tx.assignment.create({
      data: { ...data(input), classId, createdBy: actor.userId },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'assignment.created',
      objectType: 'assignment',
      objectId: row.id,
      branchId: klass.branchId,
    });
    return view(row);
  });
}

export async function updateAssignment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: AssignmentInput & { version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await findWorkAssignment(tx, actor, id);
    if (found.kind !== input.kind) throw invalid('KIND_FIXED', 'Không đổi loại bài được');
    await check(tx, found.class.courseId, found.classId, input);
    const { count } = await tx.assignment.updateMany({
      where: { id, version: input.version, status: 'DRAFT' },
      data: { ...data(input), version: { increment: 1 } },
    });
    if (count !== 1) {
      if (found.status !== 'DRAFT')
        throw conflict('INVALID_STATE', 'Bài đã đăng, không sửa được nữa');
      throw stale();
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'assignment.updated',
      objectType: 'assignment',
      objectId: id,
    });
    return view(await tx.assignment.findUniqueOrThrow({ where: { id } }));
  });
}

/** Publishing copies the questions: later changes to the bank touch nothing already set. */
export async function publishAssignment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await findWorkAssignment(tx, actor, id);
    if (found.status !== 'DRAFT') throw conflict('INVALID_STATE', 'Bài này đã được đăng');
    let questions: QuestionCopy[] | undefined;
    let rubric: RubricCriterion[] | undefined;
    let maxScore: number;
    if (found.kind === 'QUIZ') {
      const rows = await tx.question.findMany({
        where: { id: { in: found.questionIds }, courseId: found.class.courseId, active: true },
      });
      const byId = new Map(rows.map((q) => [q.id, q]));
      questions = found.questionIds.flatMap((qid) => {
        const q = byId.get(qid);
        return q
          ? [
              {
                id: q.id,
                kind: q.kind,
                prompt: q.prompt,
                options: q.options,
                answer: q.answer,
                points: q.points,
              },
            ]
          : [];
      });
      if (questions.length === 0 || questions.length !== found.questionIds.length) {
        throw invalid('NO_QUESTIONS', 'Bài trắc nghiệm cần câu hỏi còn dùng được');
      }
      maxScore = quizMax(questions);
    } else {
      rubric = rubricOf(found.rubric) ?? [...SAMPLE_RUBRIC];
      maxScore = rubric.reduce((sum, c) => sum + c.max, 0);
    }
    if (maxScore <= 0) throw invalid('NO_POINTS', 'Tổng điểm của bài phải lớn hơn 0');
    const { count } = await tx.assignment.updateMany({
      where: { id, status: 'DRAFT' },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
        maxScore,
        questions: questions as unknown as Json | undefined,
        rubric: rubric as unknown as Json | undefined,
        version: { increment: 1 },
      },
    });
    if (count !== 1) throw conflict('INVALID_STATE', 'Bài này đã được đăng');
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'assignment.published',
      objectType: 'assignment',
      objectId: id,
      branchId: found.class.branchId,
    });
    return view(await tx.assignment.findUniqueOrThrow({ where: { id } }));
  });
}

export async function closeAssignment(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const found = await findWorkAssignment(tx, actor, id);
    const { count } = await tx.assignment.updateMany({
      where: { id, status: 'PUBLISHED' },
      data: { status: 'CLOSED', version: { increment: 1 } },
    });
    if (count !== 1) throw conflict('INVALID_STATE', 'Chỉ đóng được bài đang mở');
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'assignment.closed',
      objectType: 'assignment',
      objectId: id,
      branchId: found.class.branchId,
    });
    return view(await tx.assignment.findUniqueOrThrow({ where: { id } }));
  });
}

export async function listAssignments(ctx: IdentityContext, actor: Actor, classId: string) {
  await findWorkClass(ctx.prisma, actor, classId);
  const rows = await ctx.prisma.assignment.findMany({
    where: { classId },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  const groups = await ctx.prisma.submission.groupBy({
    by: ['assignmentId', 'status'],
    where: { assignment: { classId }, status: { not: 'IN_PROGRESS' } },
    _count: true,
  });
  const count = (id: string, status: string) =>
    groups.find((g) => g.assignmentId === id && g.status === status)?._count ?? 0;
  return {
    items: rows.map((a) =>
      view(a, {
        submitted: count(a.id, 'SUBMITTED') + count(a.id, 'GRADED'),
        graded: count(a.id, 'GRADED'),
      }),
    ),
  };
}

export async function getAssignment(ctx: IdentityContext, actor: Actor, id: string) {
  const found = await findWorkAssignment(ctx.prisma, actor, id);
  const klass = await ctx.prisma.schoolClass.findUniqueOrThrow({
    where: { id: found.classId },
    select: { name: true, code: true, courseId: true },
  });
  return { ...view(found), className: klass.name, classCode: klass.code, courseId: klass.courseId };
}
