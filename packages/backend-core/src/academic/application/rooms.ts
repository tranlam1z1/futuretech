import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { branches, conflict, notFound, requireManage, stale } from './access.js';

const select = {
  id: true,
  branchId: true,
  name: true,
  capacity: true,
  active: true,
  version: true,
} as const;

export async function listRooms(ctx: IdentityContext, actor: Actor, branchId?: string) {
  const scope = branches(actor, 'classes:read');
  const items = await ctx.prisma.room.findMany({
    where: {
      ...(scope === 'all' ? {} : { branchId: { in: scope ?? [] } }),
      ...(branchId ? { branchId } : {}),
    },
    select,
    orderBy: [{ branchId: 'asc' }, { name: 'asc' }],
  });
  return { items };
}

export async function createRoom(
  ctx: IdentityContext,
  actor: Actor,
  input: { branchId: string; name: string; capacity?: number | null },
  meta: RequestMeta,
) {
  requireManage(actor, input.branchId);
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      const room = await tx.room.create({
        data: { ...input, capacity: input.capacity ?? null },
        select,
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'room.created',
        objectType: 'room',
        objectId: room.id,
        branchId: room.branchId,
      });
      return room;
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw conflict('DUPLICATE_ROOM', 'Cơ sở đã có phòng tên này');
  }
}

export async function updateRoom(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { name: string; capacity?: number | null; active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id } });
    if (!room) throw notFound();
    requireManage(actor, room.branchId);
    const { count } = await tx.room.updateMany({
      where: { id, version: input.version },
      data: {
        name: input.name,
        capacity: input.capacity ?? null,
        active: input.active,
        version: { increment: 1 },
      },
    });
    if (count === 0) throw stale();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'room.updated',
      objectType: 'room',
      objectId: id,
      branchId: room.branchId,
    });
    return tx.room.findUniqueOrThrow({ where: { id }, select });
  });
}

/** Who can be put on a class in this branch: the picker of the class form. */
export async function listClassStaff(ctx: IdentityContext, actor: Actor, branchId: string) {
  requireManage(actor, branchId);
  const people = await ctx.prisma.user.findMany({
    where: {
      disabledAt: null,
      grants: { some: { role: { in: ['TEACHER', 'TEACHING_ASSISTANT'] }, branchId } },
    },
    select: { id: true, name: true, grants: { where: { branchId }, select: { role: true } } },
    orderBy: { name: 'asc' },
  });
  return {
    items: people.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.grants.some((g) => g.role === 'TEACHER')
        ? ('TEACHER' as const)
        : ('TEACHING_ASSISTANT' as const),
    })),
  };
}
