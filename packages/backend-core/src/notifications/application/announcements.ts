import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { findWorkClass } from '../../assessment/application/access.js';
import { notifyStudents } from './notify.js';

export async function sendAnnouncement(
  ctx: IdentityContext,
  actor: Actor,
  classId: string,
  input: { title: string; body: string },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const klass = await findWorkClass(tx, actor, classId);
    const students = await tx.enrollment.findMany({
      where: { classId, status: 'ACTIVE' },
      select: { studentId: true },
    });
    const row = await tx.announcement.create({
      data: {
        classId,
        title: input.title,
        body: input.body,
        createdBy: actor.userId,
        recipients: 0,
      },
    });
    const sent = await notifyStudents(
      tx,
      students.map((s) => s.studentId),
      {
        kind: 'ANNOUNCEMENT',
        title: `${klass.name}: ${input.title}`,
        body: input.body,
        dedupeKey: () => `announcement:${row.id}`,
      },
    );
    await tx.announcement.update({ where: { id: row.id }, data: { recipients: sent } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'announcement.sent',
      objectType: 'announcement',
      objectId: row.id,
      branchId: klass.branchId,
      data: { recipients: sent },
    });
    return { id: row.id, recipients: sent };
  });
}

export async function listAnnouncements(ctx: IdentityContext, actor: Actor, classId: string) {
  await findWorkClass(ctx.prisma, actor, classId);
  const rows = await ctx.prisma.announcement.findMany({
    where: { classId },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return {
    items: rows.map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      recipients: a.recipients,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
