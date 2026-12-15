import type { IdentityContext } from './context.js';
import type { Actor } from './sessions.js';
import { type Page, paging, requireScope } from './users.js';

export async function listAuditEvents(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { action?: string; actorId?: string; objectId?: string },
) {
  const scope = requireScope(actor, 'audit:read');
  const { action, actorId, objectId } = query;
  const where = {
    action,
    actorId,
    objectId,
    ...(scope === 'all' ? {} : { branchId: { in: scope } }),
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.auditEvent.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...paging(query),
    }),
    ctx.prisma.auditEvent.count({ where }),
  ]);
  const actors = await ctx.prisma.user.findMany({
    where: { id: { in: [...new Set(rows.flatMap((row) => row.actorId ?? []))] } },
    select: { id: true, name: true },
  });
  const names = new Map(actors.map((a) => [a.id, a.name]));
  return {
    items: rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorId ? (names.get(row.actorId) ?? null) : null,
      action: row.action,
      objectType: row.objectType,
      objectId: row.objectId,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}
