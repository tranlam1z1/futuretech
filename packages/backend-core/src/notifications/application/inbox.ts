import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';

export async function listNotifications(ctx: IdentityContext, actor: Actor) {
  const [rows, unread] = await Promise.all([
    ctx.prisma.notification.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: false },
    }),
    ctx.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
  ]);
  const students = await ctx.prisma.student.findMany({
    where: { id: { in: rows.flatMap((n) => (n.studentId ? [n.studentId] : [])) } },
    select: { id: true, name: true },
  });
  const names = new Map(students.map((s) => [s.id, s.name]));
  return {
    unread,
    items: rows.map((n) => ({
      id: n.id,
      kind: n.kind,
      title: n.title,
      body: n.body,
      childName: n.studentId ? (names.get(n.studentId) ?? null) : null,
      read: n.readAt !== null,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

/** Only the owner's own notices change; other ids are ignored. */
export async function markRead(ctx: IdentityContext, actor: Actor, ids: string[] | 'all') {
  const { count } = await ctx.prisma.notification.updateMany({
    where: { userId: actor.userId, readAt: null, ...(ids === 'all' ? {} : { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  return { updated: count };
}
