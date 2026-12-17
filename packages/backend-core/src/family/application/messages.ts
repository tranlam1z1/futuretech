import type { StudentMessageInput } from '@futuretech/contracts';
import { canManageBranch, notFound } from '../../academic/application/access.js';
import { mayWork } from '../../assessment/application/access.js';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { notifyUser } from '../../notifications/application/notify.js';
import { getChild } from '../../people/application/portal.js';

/** Staff of the pupil's branch office, or the main teacher of a class the pupil is in. */
async function requirePupilStaff(ctx: IdentityContext, actor: Actor, studentId: string) {
  const student = await ctx.prisma.student.findUnique({
    where: { id: studentId },
    select: {
      name: true,
      branchId: true,
      enrollments: {
        where: { status: 'ACTIVE' },
        select: { class: { select: { branchId: true, teacherId: true } } },
      },
    },
  });
  const allowed =
    student &&
    (canManageBranch(actor, student.branchId) ||
      student.enrollments.some((e) => mayWork(actor, e.class)));
  if (!allowed) throw notFound();
  return student;
}

async function thread(ctx: IdentityContext, studentId: string) {
  const rows = await ctx.prisma.studentMessage.findMany({
    where: { studentId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const users = await ctx.prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.authorId))] } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return {
    items: rows.reverse().map((r) => ({
      id: r.id,
      authorName: names.get(r.authorId) ?? '',
      fromFamily: r.fromFamily,
      review: r.review,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function childMessages(ctx: IdentityContext, actor: Actor, studentId: string) {
  await getChild(ctx, actor, studentId);
  return thread(ctx, studentId);
}

export async function studentMessages(ctx: IdentityContext, actor: Actor, studentId: string) {
  await requirePupilStaff(ctx, actor, studentId);
  return thread(ctx, studentId);
}

/** A parent writes; the main teachers of the child's current classes are told. */
export async function sendFromParent(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: StudentMessageInput,
) {
  const child = await getChild(ctx, actor, studentId);
  await ctx.prisma.$transaction(async (tx) => {
    const message = await tx.studentMessage.create({
      data: { studentId, authorId: actor.userId, fromFamily: true, body: input.body },
    });
    const classes = await tx.enrollment.findMany({
      where: { studentId, status: 'ACTIVE' },
      select: { class: { select: { teacherId: true } } },
    });
    for (const teacherId of new Set(classes.map((e) => e.class.teacherId))) {
      await notifyUser(tx, teacherId, {
        title: `Phụ huynh của ${child.name} nhắn tin`,
        body: input.body.slice(0, 200),
        dedupeKey: `message:${message.id}`,
      });
    }
  });
  return thread(ctx, studentId);
}

/** Staff write to the parents, never to the pupil's own account. */
export async function sendFromStaff(
  ctx: IdentityContext,
  actor: Actor,
  studentId: string,
  input: StudentMessageInput,
) {
  const student = await requirePupilStaff(ctx, actor, studentId);
  const review = input.review ?? false;
  await ctx.prisma.$transaction(async (tx) => {
    const message = await tx.studentMessage.create({
      data: { studentId, authorId: actor.userId, fromFamily: false, review, body: input.body },
    });
    const links = await tx.guardianLink.findMany({
      where: { studentId, verifiedAt: { not: null }, revokedAt: null },
      select: { guardian: { select: { userId: true } } },
    });
    for (const { guardian } of links) {
      if (!guardian.userId) continue;
      await notifyUser(tx, guardian.userId, {
        title: review ? `Nhận xét về ${student.name}` : `Tin nhắn về ${student.name}`,
        body: input.body.slice(0, 200),
        dedupeKey: `message:${message.id}`,
      });
    }
  });
  return thread(ctx, studentId);
}
