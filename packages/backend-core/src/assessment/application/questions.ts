import type { Prisma } from '@futuretech/database';
import { findCourse, courseScope, writeScope } from '../../curriculum/application/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { questionProblem, type QuestionKind } from '../domain/marking.js';
import { invalid, notFound, stale } from './access.js';

export interface QuestionInput {
  kind: QuestionKind;
  prompt: string;
  options: string[];
  answer: unknown;
  points: number;
}

const view = (q: Prisma.QuestionGetPayload<object>) => ({
  id: q.id,
  courseId: q.courseId,
  kind: q.kind,
  prompt: q.prompt,
  options: q.options,
  answer: q.answer,
  points: q.points,
  active: q.active,
  version: q.version,
});

function check(input: QuestionInput) {
  const problem = questionProblem(input.kind, input.options, input.answer);
  if (problem) throw invalid('INVALID_QUESTION', problem);
}

const json = (value: unknown) => (value == null ? undefined : (value as Prisma.InputJsonValue));

/** Anyone who may read the course reads its bank, answers included: they are staff. */
export async function listQuestions(ctx: IdentityContext, actor: Actor, courseId: string) {
  await findCourse(ctx.prisma, actor, courseId, courseScope(actor));
  const rows = await ctx.prisma.question.findMany({
    where: { courseId },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return { items: rows.map(view) };
}

/** Chapter titles only, for whoever may see the question bank. */
export async function listChapterOptions(ctx: IdentityContext, actor: Actor, courseId: string) {
  await findCourse(ctx.prisma, actor, courseId, courseScope(actor));
  const items = await ctx.prisma.chapter.findMany({
    where: { courseId },
    orderBy: { position: 'asc' },
    select: { id: true, title: true },
  });
  return { items };
}

export async function createQuestion(
  ctx: IdentityContext,
  actor: Actor,
  courseId: string,
  input: QuestionInput,
  meta: RequestMeta,
) {
  check(input);
  return ctx.prisma.$transaction(async (tx) => {
    await findCourse(tx, actor, courseId, writeScope(actor));
    const row = await tx.question.create({
      data: {
        courseId,
        kind: input.kind,
        prompt: input.prompt,
        options: input.options,
        answer: json(input.answer),
        points: input.points,
        createdBy: actor.userId,
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'question.created',
      objectType: 'question',
      objectId: row.id,
    });
    return view(row);
  });
}

export async function updateQuestion(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: QuestionInput & { active: boolean; version: number },
  meta: RequestMeta,
) {
  check(input);
  return ctx.prisma.$transaction(async (tx) => {
    const found = await tx.question.findUnique({ where: { id } });
    if (!found) throw notFound();
    await findCourse(tx, actor, found.courseId, writeScope(actor));
    if (found.kind !== input.kind)
      throw invalid('KIND_FIXED', 'Không đổi loại câu hỏi được, hãy tạo câu mới');
    const { count } = await tx.question.updateMany({
      where: { id, version: input.version },
      data: {
        prompt: input.prompt,
        options: input.options,
        answer: json(input.answer),
        points: input.points,
        active: input.active,
        version: { increment: 1 },
      },
    });
    if (count !== 1) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: input.active ? 'question.updated' : 'question.deactivated',
      objectType: 'question',
      objectId: id,
    });
    return view(await tx.question.findUniqueOrThrow({ where: { id } }));
  });
}
