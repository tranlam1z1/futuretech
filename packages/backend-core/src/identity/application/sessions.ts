import { createHash, randomBytes } from 'node:crypto';
import { type Grant, nextStep, type Step } from '../domain/access.js';
import { DomainError } from '../domain/errors.js';
import type { Db, IdentityContext } from './context.js';

export const IDLE_TIMEOUT_MS = 60 * 60_000;
export const ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60_000;
/** `lastSeenAt` is written at most this often. */
const TOUCH_INTERVAL_MS = 60_000;

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

export interface IssuedSession {
  token: string;
  expiresAt: Date;
}

export interface Actor {
  userId: string;
  sessionId: string;
  name: string;
  grants: Grant[];
  mfaEnabled: boolean;
  mfaVerifiedAt: Date | null;
  expiresAt: Date;
  /** What the account must still do before it may use anything else. */
  step: Step | null;
}

export async function createSession(
  db: Db,
  userId: string,
  options: { mfaVerifiedAt?: Date | null; expiresAt?: Date } = {},
): Promise<IssuedSession> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = options.expiresAt ?? new Date(Date.now() + ABSOLUTE_TIMEOUT_MS);
  await db.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      expiresAt,
      mfaVerifiedAt: options.mfaVerifiedAt ?? null,
    },
  });
  return { token, expiresAt };
}

/** Fails when the session was revoked after the request started: nothing new may come of it. */
export async function endOwnSession(db: Db, actor: Actor): Promise<void> {
  const { count } = await db.session.updateMany({
    where: { id: actor.sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (count !== 1) {
    throw new DomainError('unauthenticated', 'UNAUTHENTICATED', 'Vui lòng đăng nhập');
  }
}

/** Replaces the current session after a privilege change; the lifetime is not extended. */
export async function rotateSession(
  db: Db,
  actor: Actor,
  mfaVerifiedAt: Date | null,
): Promise<IssuedSession> {
  await endOwnSession(db, actor);
  return createSession(db, actor.userId, { mfaVerifiedAt, expiresAt: actor.expiresAt });
}

export async function revokeSessions(db: Db, userId: string): Promise<void> {
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/** Grants and account state are read on every request, so changes apply at once. */
export async function resolveSession(ctx: IdentityContext, token: string): Promise<Actor | null> {
  const now = new Date();
  const session = await ctx.prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { include: { grants: true } } },
  });
  if (
    !session ||
    session.revokedAt ||
    session.user.disabledAt ||
    session.expiresAt <= now ||
    now.getTime() - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS
  ) {
    return null;
  }
  if (now.getTime() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await ctx.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now } });
  }
  const { user } = session;
  const grants: Grant[] = user.grants.map(({ role, branchId }) => ({ role, branchId }));
  const mfaEnabled = user.mfaEnabledAt !== null;
  return {
    userId: user.id,
    sessionId: session.id,
    name: user.name,
    grants,
    mfaEnabled,
    mfaVerifiedAt: session.mfaVerifiedAt,
    expiresAt: session.expiresAt,
    step: nextStep({
      mfaEnabled,
      mfaVerified: session.mfaVerifiedAt !== null,
      mustChangePassword: user.mustChangePassword,
      grants,
    }),
  };
}
