import { randomBytes } from 'node:crypto';
import type { Prisma } from '@futuretech/database';
import { branchScope, type Grant, grantProblem, type Permission } from '../domain/access.js';
import { DomainError } from '../domain/errors.js';
import { normalizeIdentifier } from '../domain/identifier.js';
import { hashPassword } from '../domain/password.js';
import { recordAudit } from './audit.js';
import type { Db, IdentityContext, RequestMeta } from './context.js';
import type { Actor } from './sessions.js';
import { revokeSessions } from './sessions.js';

export interface Page {
  page: number;
  pageSize: number;
}

export const paging = ({ page, pageSize }: Page) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

const invalid = (code: string, message: string) => new DomainError('validation', code, message);
const stale = () =>
  new DomainError('conflict', 'STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');
const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');

/** `null` means no access at all; the guard should already have refused. */
export function requireScope(actor: Actor, permission: Permission): 'all' | string[] {
  const scope = branchScope(actor.grants, permission);
  if (scope === null) {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
  }
  return scope;
}

const withGrants = { grants: { select: { role: true, branchId: true } } } as const;
type UserRow = Prisma.UserGetPayload<{ include: typeof withGrants }>;

export interface UserRecord {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  disabled: boolean;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  version: number;
  roles: Grant[];
}

/** The only shape in which an account leaves the server: no hashes, no secrets. */
const view = (user: UserRow): UserRecord => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  disabled: user.disabledAt !== null,
  mustChangePassword: user.mustChangePassword,
  mfaEnabled: user.mfaEnabledAt !== null,
  version: user.version,
  roles: user.grants,
});

/** Student accounts are managed through the student profile only. */
const ADMINISTRABLE: Prisma.UserWhereInput = { kind: { not: 'STUDENT' } };

const visibleTo = (actor: Actor): Prisma.UserWhereInput => {
  const scope = requireScope(actor, 'users:read');
  return scope === 'all' ? {} : { grants: { some: { branchId: { in: scope } } } };
};

export async function listUsers(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & { search?: string },
) {
  const contains = query.search;
  const where: Prisma.UserWhereInput = {
    AND: [
      ADMINISTRABLE,
      visibleTo(actor),
      contains
        ? {
            OR: [
              { name: { contains, mode: 'insensitive' } },
              { email: { contains, mode: 'insensitive' } },
              { phone: { contains } },
            ],
          }
        : {},
    ],
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.user.findMany({
      where,
      include: withGrants,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.user.count({ where }),
  ]);
  return { items: rows.map(view), total, page: query.page, pageSize: query.pageSize };
}

async function findUser(db: Db, id: string, scope: Prisma.UserWhereInput = {}) {
  const user = await db.user.findFirst({
    where: { AND: [{ id }, ADMINISTRABLE, scope] },
    include: withGrants,
  });
  if (!user) throw notFound();
  return user;
}

export async function getUser(ctx: IdentityContext, actor: Actor, id: string) {
  return view(await findUser(ctx.prisma, id, visibleTo(actor)));
}

/** Empty strings clear a contact; at least one must remain. */
function contacts(input: { email?: string; phone?: string }) {
  const parse = (value: string | undefined, kind: 'email' | 'phone', message: string) => {
    if (!value) return null;
    const result = normalizeIdentifier(value) as Record<string, string> | null;
    if (!result?.[kind]) throw invalid('INVALID_CONTACT', message);
    return result[kind];
  };
  const email = parse(input.email, 'email', 'Email không hợp lệ');
  const phone = parse(input.phone, 'phone', 'Số điện thoại không hợp lệ');
  if (!email && !phone) throw invalid('CONTACT_REQUIRED', 'Cần email hoặc số điện thoại');
  return { email, phone };
}

async function checkGrants(db: Db, grants: Grant[]): Promise<Grant[]> {
  const unique = [...new Map(grants.map((g) => [`${g.role}@${g.branchId}`, g])).values()];
  for (const grant of unique) {
    if (grant.role === 'STUDENT') {
      throw invalid('INVALID_GRANT', 'Tài khoản học viên được tạo từ hồ sơ học viên');
    }
    const problem = grantProblem(grant);
    if (problem) throw invalid('INVALID_GRANT', problem);
  }
  const ids = [...new Set(unique.flatMap((g) => g.branchId ?? []))];
  const active = await db.branch.count({ where: { id: { in: ids }, active: true } });
  if (active !== ids.length) throw invalid('INVALID_BRANCH', 'Cơ sở không tồn tại hoặc đã ngừng');
  return unique;
}

async function refuseDuplicates<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    throw new DomainError('conflict', 'DUPLICATE_ACCOUNT', 'Email hoặc số điện thoại đã được dùng');
  }
}

const temporaryPassword = () => randomBytes(12).toString('base64url');
const describe = (grants: Grant[]) =>
  grants.map((g) => (g.branchId ? `${g.role}@${g.branchId}` : g.role)).sort();

/** `actorId` is null only for the operator command line. */
export async function createUser(
  ctx: IdentityContext,
  actorId: string | null,
  input: { name: string; email?: string; phone?: string; roles: Grant[] },
  meta: RequestMeta,
) {
  const contact = contacts(input);
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  const user = await refuseDuplicates(
    ctx.prisma.$transaction(async (tx) => {
      const grants = await checkGrants(tx, input.roles);
      const created = await tx.user.create({
        data: { name: input.name, ...contact, passwordHash, grants: { create: grants } },
        include: withGrants,
      });
      await recordAudit(tx, meta, {
        actorId,
        action: 'user.created',
        objectType: 'user',
        objectId: created.id,
        data: { roles: describe(grants) },
      });
      return created;
    }),
  );
  return { user: view(user), temporaryPassword: password };
}

/** Applies a change only if nobody else edited the row since the caller read it. */
async function claimVersion(db: Db, id: string, version: number): Promise<void> {
  const { count } = await db.user.updateMany({
    where: { id, version, ...ADMINISTRABLE },
    data: { version: { increment: 1 } },
  });
  if (count === 0) {
    await findUser(db, id);
    throw stale();
  }
}

export async function updateUser(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { name: string; email?: string; phone?: string; version: number },
  meta: RequestMeta,
) {
  const contact = contacts(input);
  return refuseDuplicates(
    ctx.prisma.$transaction(async (tx) => {
      await claimVersion(tx, id, input.version);
      const before = await findUser(tx, id);
      const next = { name: input.name, ...contact };
      const fields = (['name', 'email', 'phone'] as const).filter((f) => before[f] !== next[f]);
      const updated = await tx.user.update({ where: { id }, data: next, include: withGrants });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'user.updated',
        objectType: 'user',
        objectId: id,
        data: { fields: [...fields] },
      });
      return view(updated);
    }),
  );
}

function refuseSelf(actor: Actor, id: string): void {
  if (actor.userId === id) {
    throw new DomainError(
      'forbidden',
      'SELF_CHANGE',
      'Không thể thực hiện thao tác này trên chính mình',
    );
  }
}

/**
 * Serialises changes that can remove an admin, then requires that another active
 * one remains. Without the lock two admins could disable each other at once.
 */
async function keepAnAdmin(tx: Db, removedUserId: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identity.admins'))`;
  const others = await tx.user.count({
    where: { id: { not: removedUserId }, disabledAt: null, grants: { some: { role: 'ADMIN' } } },
  });
  if (others === 0) {
    throw new DomainError('conflict', 'LAST_ADMIN', 'Phải còn ít nhất một quản trị viên hoạt động');
  }
}

export async function setRoles(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { roles: Grant[]; version: number },
  meta: RequestMeta,
) {
  refuseSelf(actor, id);
  return ctx.prisma.$transaction(async (tx) => {
    await claimVersion(tx, id, input.version);
    const grants = await checkGrants(tx, input.roles);
    const before = await findUser(tx, id);
    if (before.grants.some((g) => g.role === 'ADMIN') && !grants.some((g) => g.role === 'ADMIN')) {
      await keepAnAdmin(tx, id);
    }
    // A cookie taken before a promotion must not inherit the new role.
    await revokeSessions(tx, id);
    await tx.roleGrant.deleteMany({ where: { userId: id } });
    await tx.roleGrant.createMany({ data: grants.map((g) => ({ ...g, userId: id })) });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'user.roles_changed',
      objectType: 'user',
      objectId: id,
      data: { before: describe(before.grants), after: describe(grants) },
    });
    return view(await findUser(tx, id));
  });
}

export async function setDisabled(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  disabled: boolean,
  meta: RequestMeta,
) {
  refuseSelf(actor, id);
  return ctx.prisma.$transaction(async (tx) => {
    const user = await findUser(tx, id);
    if (disabled) {
      if (user.grants.some((g) => g.role === 'ADMIN')) await keepAnAdmin(tx, id);
      await revokeSessions(tx, id);
    }
    const updated = await tx.user.update({
      where: { id },
      data: { disabledAt: disabled ? new Date() : null, version: { increment: 1 } },
      include: withGrants,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: disabled ? 'user.disabled' : 'user.enabled',
      objectType: 'user',
      objectId: id,
    });
    return view(updated);
  });
}

export async function resetPassword(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  refuseSelf(actor, id);
  const password = temporaryPassword();
  const passwordHash = await hashPassword(password);
  await ctx.prisma.$transaction(async (tx) => {
    await findUser(tx, id);
    await tx.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword: true, version: { increment: 1 } },
    });
    await revokeSessions(tx, id);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'user.password_reset',
      objectType: 'user',
      objectId: id,
    });
  });
  return { temporaryPassword: password };
}

export async function resetMfa(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
): Promise<void> {
  refuseSelf(actor, id);
  await ctx.prisma.$transaction(async (tx) => {
    await findUser(tx, id);
    await tx.user.update({
      where: { id },
      data: { mfaSecret: null, mfaEnabledAt: null, mfaLastStep: null, version: { increment: 1 } },
    });
    await tx.recoveryCode.deleteMany({ where: { userId: id } });
    await revokeSessions(tx, id);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'user.mfa_reset',
      objectType: 'user',
      objectId: id,
    });
  });
}
