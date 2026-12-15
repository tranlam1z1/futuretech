import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { DomainError } from '../../identity/domain/errors.js';
import { type HostEntry, normalizeHost } from '../domain/hosts.js';

const select = {
  id: true,
  host: true,
  name: true,
  subdomains: true,
  active: true,
  version: true,
} as const;

export async function listHosts(ctx: IdentityContext) {
  return { items: await ctx.prisma.allowedHost.findMany({ select, orderBy: { host: 'asc' } }) };
}

/** What links are checked against: only entries that are switched on. */
export async function activeHosts(db: Db): Promise<HostEntry[]> {
  return db.allowedHost.findMany({
    where: { active: true },
    select: { host: true, subdomains: true },
  });
}

export async function createHost(
  ctx: IdentityContext,
  actor: Actor,
  input: { host: string; name: string; subdomains: boolean },
  meta: RequestMeta,
) {
  const host = normalizeHost(input.host);
  if (!host) {
    throw new DomainError(
      'validation',
      'INVALID_HOST',
      'Chỉ nhận tên miền, không nhận địa chỉ IP, cổng hay đường dẫn',
    );
  }
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      const created = await tx.allowedHost.create({
        data: { host, name: input.name, subdomains: input.subdomains, createdBy: actor.userId },
        select,
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'host.created',
        objectType: 'allowed_host',
        objectId: created.id,
        data: { subdomains: input.subdomains },
      });
      return created;
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw new DomainError('conflict', 'DUPLICATE_HOST', 'Tên miền này đã có trong danh sách');
  }
}

export async function updateHost(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { name: string; subdomains: boolean; active: boolean; version: number },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.allowedHost.updateMany({
      where: { id, version: input.version },
      data: {
        name: input.name,
        subdomains: input.subdomains,
        active: input.active,
        version: { increment: 1 },
      },
    });
    if (count === 0) {
      if (!(await tx.allowedHost.count({ where: { id } }))) {
        throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
      }
      throw new DomainError(
        'conflict',
        'STALE_VERSION',
        'Dữ liệu đã được người khác sửa. Vui lòng tải lại.',
      );
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'host.updated',
      objectType: 'allowed_host',
      objectId: id,
      data: { active: input.active, subdomains: input.subdomains },
    });
    return tx.allowedHost.findUniqueOrThrow({ where: { id }, select });
  });
}
