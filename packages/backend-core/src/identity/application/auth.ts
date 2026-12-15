import { randomBytes } from 'node:crypto';
import { nextStep, type Step } from '../domain/access.js';
import { DomainError } from '../domain/errors.js';
import { normalizeIdentifier } from '../domain/identifier.js';
import { hashPassword, verifyPassword } from '../domain/password.js';
import { open, seal } from '../domain/secret-box.js';
import { generateTotpSecret, matchTotp } from '../domain/totp.js';
import { recordAudit } from './audit.js';
import type { Db, IdentityContext, RequestMeta } from './context.js';
import {
  type Actor,
  createSession,
  endOwnSession,
  type IssuedSession,
  revokeSessions,
  rotateSession,
  sha256,
} from './sessions.js';

const RECOVERY_CODES = 10;

export interface SignIn extends IssuedSession {
  step: Step | null;
}

const badCredentials = () =>
  new DomainError('unauthenticated', 'INVALID_CREDENTIALS', 'Thông tin đăng nhập không đúng');
const badCode = () =>
  new DomainError('unauthenticated', 'INVALID_CODE', 'Mã xác thực không đúng hoặc đã dùng');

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
    const step = nextStep({
      mfaEnabled: user.mfaEnabledAt !== null,
      mfaVerified: false,
      mustChangePassword: user.mustChangePassword,
      grants: user.grants,
    });
    return { ...session, step };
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

/** After a change, the step is recomputed from the stored account. */
async function stepAfter(db: Db, userId: string, mfaVerified: boolean): Promise<Step | null> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: { grants: true },
  });
  return nextStep({
    mfaEnabled: user.mfaEnabledAt !== null,
    mfaVerified,
    mustChangePassword: user.mustChangePassword,
    grants: user.grants,
  });
}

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
    const session = await createSession(tx, user.id, {
      mfaVerifiedAt: actor.mfaVerifiedAt,
      expiresAt: actor.expiresAt,
    });
    await recordAudit(tx, meta, {
      actorId: user.id,
      action: 'auth.password_changed',
      objectType: 'user',
      objectId: user.id,
    });
    return { ...session, step: await stepAfter(tx, user.id, actor.mfaVerifiedAt !== null) };
  });
}

export async function enrollMfa(
  ctx: IdentityContext,
  actor: Actor,
  meta: RequestMeta = {},
): Promise<{ secret: string; otpauthUrl: string }> {
  const secret = generateTotpSecret();
  const user = await ctx.prisma.$transaction(async (tx) => {
    // Never overwrite a factor that became active after the request was authorised.
    const { count } = await tx.user.updateMany({
      where: { id: actor.userId, mfaEnabledAt: null },
      data: { mfaSecret: seal(secret, ctx.mfaKey), mfaLastStep: null },
    });
    if (count !== 1) {
      throw new DomainError('conflict', 'MFA_ALREADY_ENABLED', 'Xác thực hai bước đã được bật');
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'auth.mfa_enrollment_started',
      objectType: 'user',
      objectId: actor.userId,
    });
    return tx.user.findUniqueOrThrow({ where: { id: actor.userId } });
  });
  const label = encodeURIComponent(`FutureTech:${user.email ?? user.phone}`);
  return { secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=FutureTech` };
}

/** Marks the matched time step as used; a concurrent request with the same code loses. */
async function consumeTotp(
  ctx: IdentityContext,
  db: Db,
  userId: string,
  code: string,
): Promise<boolean> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.mfaSecret) return false;
  const step = matchTotp(open(user.mfaSecret, ctx.mfaKey), code, new Date(), user.mfaLastStep);
  if (step === null) return false;
  const { count } = await db.user.updateMany({
    where: { id: userId, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] },
    data: { mfaLastStep: step },
  });
  return count === 1;
}

export async function confirmMfa(
  ctx: IdentityContext,
  actor: Actor,
  code: string,
  meta: RequestMeta,
): Promise<SignIn & { recoveryCodes: string[] }> {
  const recoveryCodes = Array.from({ length: RECOVERY_CODES }, () => {
    // 80 bits: the stored hash cannot be brute-forced from a leaked backup.
    return randomBytes(10).toString('hex').match(/.{5}/g)!.join('-');
  });
  const attempt = ctx.prisma.$transaction(async (tx) => {
    if (!(await consumeTotp(ctx, tx, actor.userId, code))) throw badCode();
    const now = new Date();
    await tx.user.update({ where: { id: actor.userId }, data: { mfaEnabledAt: now } });
    await tx.recoveryCode.deleteMany({ where: { userId: actor.userId } });
    await tx.recoveryCode.createMany({
      data: recoveryCodes.map((value) => ({
        userId: actor.userId,
        codeHash: sha256(value.replaceAll('-', '')),
      })),
    });
    const session = await rotateSession(tx, actor, now);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'auth.mfa_enabled',
      objectType: 'user',
      objectId: actor.userId,
    });
    return { ...session, recoveryCodes, step: await stepAfter(tx, actor.userId, true) };
  });
  return attempt.catch(async (error: unknown) => {
    if (error instanceof DomainError && error.code === 'INVALID_CODE') {
      await recordFailure(ctx, actor, 'auth.mfa_failed', meta);
    }
    throw error;
  });
}

/** Accepts a current TOTP code or an unused recovery code. */
export async function verifyMfa(
  ctx: IdentityContext,
  actor: Actor,
  code: string,
  meta: RequestMeta,
): Promise<SignIn> {
  const attempt = ctx.prisma.$transaction(async (tx) => {
    const recovery = /^\d{6}$/.test(code) ? null : code.toLowerCase().replace(/[\s-]/g, '');
    const accepted = recovery
      ? (
          await tx.recoveryCode.updateMany({
            where: { userId: actor.userId, codeHash: sha256(recovery), usedAt: null },
            data: { usedAt: new Date() },
          })
        ).count === 1
      : await consumeTotp(ctx, tx, actor.userId, code);
    if (!accepted) throw badCode();

    const session = await rotateSession(tx, actor, new Date());
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: recovery ? 'auth.recovery_code_used' : 'auth.mfa_verified',
      objectType: 'user',
      objectId: actor.userId,
    });
    return { ...session, step: await stepAfter(tx, actor.userId, true) };
  });
  return attempt.catch(async (error: unknown) => {
    if (error instanceof DomainError && error.code === 'INVALID_CODE') {
      await recordFailure(ctx, actor, 'auth.mfa_failed', meta);
    }
    throw error;
  });
}
