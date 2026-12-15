import { DomainError } from '../domain/errors.js';
import { recordAudit } from './audit.js';
import type { IdentityContext, RequestMeta } from './context.js';
import type { Actor } from './sessions.js';
import { type Page, paging, requireScope } from './users.js';

const select = {
  id: true,
  code: true,
  name: true,
  address: true,
  active: true,
  version: true,
} as const;

export async function listBranches(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { search?: string },
) {
  const scope = requireScope(actor, 'branches:read');
  const where = {
    ...(scope === 'all' ? {} : { id: { in: scope } }),
    ...(query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : {}),
  };
  const [items, total] = await ctx.prisma.$transaction([
    ctx.prisma.branch.findMany({ where, select, orderBy: { code: 'asc' }, ...paging(query) }),
    ctx.prisma.branch.count({ where }),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function createBranch(
  ctx: IdentityContext,
  actor: Actor,
  input: { code: string; name: string; address?: string },
  meta: RequestMeta,
) {
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      const branch = await tx.branch.create({
        data: { code: input.code, name: input.name, address: input.address || null },
        select,
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'branch.created',
        objectType: 'branch',
        objectId: branch.id,
        branchId: branch.id,
      });
      return branch;
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw new DomainError('conflict', 'DUPLICATE_BRANCH', 'Mã cơ sở đã tồn tại');
  }
}

export async function updateBranch(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { name: string; address?: string; active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.branch.updateMany({
      where: { id, version: input.version },
      data: {
        name: input.name,
        address: input.address || null,
        active: input.active,
        version: { increment: 1 },
      },
    });
    const branch = await tx.branch.findUnique({ where: { id }, select });
    if (!branch) throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
    if (count === 0) {
      throw new DomainError(
        'conflict',
        'STALE_VERSION',
        'Dữ liệu đã được người khác sửa. Vui lòng tải lại.',
      );
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'branch.updated',
      objectType: 'branch',
      objectId: id,
      branchId: id,
      data: { active: branch.active },
    });
    return branch;
  });
}
