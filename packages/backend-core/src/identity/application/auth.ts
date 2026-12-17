import { randomBytes } from 'node:crypto';
import { nextStep, type Step } from '../domain/access.js';
import { DomainError } from '../domain/errors.js';
import { normalizeIdentifier } from '../domain/identifier.js';
import { hashPassword, verifyPassword } from '../domain/password.js';
import { recordAudit } from './audit.js';
import type { IdentityContext, RequestMeta } from './context.js';
import {
  type Actor,
  createSession,
  endOwnSession,
  type IssuedSession,
  revokeSessions,
} from './sessions.js';

export interface SignIn extends IssuedSession {
  step: Step | null;
}

const badCredentials = () =>
  new DomainError('unauthenticated', 'INVALID_CREDENTIALS', 'Thông tin đăng nhập không đúng');

/** Compared against when there is no account, so both cases cost the same. */
const decoyHash = hashPassword(randomBytes(32).toString('base64'));

export async function login(
  ctx: IdentityContext,
  input: { identifier: string; password: string },
  meta: RequestMeta,
): Promise<SignIn> {
  const identifier = normalizeIdentifier(input.identifier);
  const user = identifier
    ? await ctx.prisma.user.findUnique({ where: identifier, include: { grants: true } })
    : null;
  const matches = await verifyPassword(input.password, user?.passwordHash ?? (await decoyHash));
  if (!user || !matches || user.disabledAt) {
    await recordAudit(ctx.prisma, meta, {
      action: 'auth.login_failed',
      objectType: 'user',
      objectId: user?.id,
    });
    throw badCredentials();
  }
  return ctx.prisma.$transaction(async (tx) => {
    // A password change or lock-out that ran during the slow hash check must win.
    const [current] = await tx.$queryRaw<{ password_hash: string; disabled_at: Date | null }[]>`
      SELECT password_hash, disabled_at FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
    if (!current || current.disabled_at || current.password_hash !== user.passwordHash) {
      throw badCredentials();
    }
    const session = await createSession(tx, user.id);
    await recordAudit(tx, meta, {
      actorId: user.id,
      action: 'auth.login',
      objectType: 'user',
      objectId: user.id,
    });
    return { ...session, step: nextStep(user) };
  });
}

export async function logout(ctx: IdentityContext, actor: Actor, meta: RequestMeta): Promise<void> {
  await ctx.prisma.$transaction(async (tx) => {
    await tx.session.update({ where: { id: actor.sessionId }, data: { revokedAt: new Date() } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'auth.logout',
      objectType: 'user',
      objectId: actor.userId,
    });
  });
}

/** Written outside any transaction, so the refusal cannot roll it back. */
const recordFailure = (ctx: IdentityContext, actor: Actor, action: string, meta: RequestMeta) =>
  recordAudit(ctx.prisma, meta, {
    actorId: actor.userId,
    action,
    objectType: 'user',
    objectId: actor.userId,
  });

export async function changePassword(
  ctx: IdentityContext,
  actor: Actor,
  input: { currentPassword: string; newPassword: string },
  meta: RequestMeta,
): Promise<SignIn> {
  const user = await ctx.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    await recordFailure(ctx, actor, 'auth.password_change_failed', meta);
    throw badCredentials();
  }

  const asIdentifier = normalizeIdentifier(input.newPassword);
  const reusesIdentifier =
    asIdentifier !== null &&
    (('email' in asIdentifier && asIdentifier.email === user.email) ||
      ('phone' in asIdentifier && asIdentifier.phone === user.phone));
  if (input.newPassword === input.currentPassword || reusesIdentifier) {
    throw new DomainError(
      'validation',
      'WEAK_PASSWORD',
      'Mật khẩu mới phải khác mật khẩu cũ, email và số điện thoại',
    );
  }
  const passwordHash = await hashPassword(input.newPassword);

  return ctx.prisma.$transaction(async (tx) => {
    // Conditional on the hash just verified: an admin reset in between must not be overwritten.
    const { count } = await tx.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash, disabledAt: null },
      data: { passwordHash, mustChangePassword: false },
    });
    if (count !== 1) throw badCredentials();
    await endOwnSession(tx, actor);
    await revokeSessions(tx, user.id);
    const session = await createSession(tx, user.id, { expiresAt: actor.expiresAt });
    await recordAudit(tx, meta, {
      actorId: user.id,
      action: 'auth.password_changed',
      objectType: 'user',
      objectId: user.id,
    });
    return { ...session, step: null };
  });
}
