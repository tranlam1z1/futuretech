import {
  changePassword,
  enrollMfa,
  type IdentityContext,
  resolveSession,
  sha256,
  verifyMfa,
} from '@futuretech/backend-core';
import { randomUUID } from 'node:crypto';
import {
  call,
  createUser,
  currentCode,
  env,
  type Harness,
  PASSWORD,
  sessionCookie,
  signIn,
  signInAs,
  startApp,
} from './support.js';

let h: Harness;
let ctx: IdentityContext;
beforeAll(async () => {
  h = await startApp();
  ctx = { prisma: h.prisma, mfaKey: Buffer.from(env.MFA_ENCRYPTION_KEY, 'base64') };
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

const actorOf = async (cookie: string) => (await resolveSession(ctx, cookie.split('=')[1]!))!;
const login = (identifier: string, password = PASSWORD) =>
  call(h, 'post', '/auth/login').send({ identifier, password });
const events = (objectId: string) =>
  h.prisma.auditEvent
    .findMany({ where: { objectId } })
    .then((rows) => rows.map((row) => row.action));

describe('client address', () => {
  it('ignores a forwarded address when no proxy is configured', async () => {
    const user = await createUser(h);
    for (let i = 0; i < 5; i++) {
      await login(user.email, 'wrong-password-000')
        .set('x-forwarded-for', `203.0.113.${i}`)
        .expect(401);
    }
    await login(user.email).set('x-forwarded-for', '203.0.113.99').expect(429);
  });
});

describe('races', () => {
  const change = async (cookie: string, next: string) =>
    changePassword(
      ctx,
      await actorOf(cookie),
      { currentPassword: PASSWORD, newPassword: next },
      {},
    );

  it('a sign-in with the old password cannot outlive a password change', async () => {
    const user = await createUser(h);
    let attempt!: PromiseLike<{ status: number }>;
    await h.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${user.id}::uuid FOR UPDATE`;
      attempt = login(user.email).then((res) => res);
      await new Promise((done) => setTimeout(done, 700)); // the sign-in is now waiting
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: 'replaced' } });
    });
    expect((await attempt).status).toBe(401);
    expect(await h.prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it('two password changes from one session cannot both win', async () => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    const actor = await actorOf(cookie);
    const run = (next: string) =>
      changePassword(ctx, actor, { currentPassword: PASSWORD, newPassword: next }, {});
    const results = await Promise.allSettled([run('first-new-password'), run('second-new-pass')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('a session revoked mid-request mints nothing', async () => {
    const user = await createUser(h, { mfa: true });
    const cookie = await signIn(h, user.email);
    const actor = await actorOf(cookie);
    await h.prisma.session.updateMany({
      where: { userId: user.id },
      data: { revokedAt: new Date() },
    });
    await expect(verifyMfa(ctx, actor, currentCode(user.secret!), {})).rejects.toThrow();
    expect(await h.prisma.session.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
    await expect(change(cookie, 'another-new-password')).rejects.toThrow();
  });

  it('enrolment cannot replace a second factor that became active meanwhile', async () => {
    const user = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const actor = await actorOf(await signIn(h, user.email));
    await h.prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: 'owner', mfaEnabledAt: new Date() },
    });
    await expect(enrollMfa(ctx, actor)).rejects.toThrow();
    const stored = await h.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.mfaSecret).toBe('owner');
  });
});

describe('role changes', () => {
  it('end the sessions of the account, so a stolen cookie gains nothing', async () => {
    const admin = await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true });
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await call(h, 'put', `/users/${user.id}/roles`, await signInAs(h, admin))
      .send({ roles: [{ role: 'ADMIN', branchId: null }], version: 1 })
      .expect(200);
    await call(h, 'get', '/auth/me', cookie).expect(401);
  });
});

describe('failed attempts are visible', () => {
  it('records wrong second factors and wrong current passwords', async () => {
    const user = await createUser(h, { mfa: true });
    const pending = await signIn(h, user.email);
    const wrong = currentCode(user.secret!) === '000000' ? '111111' : '000000';
    await call(h, 'post', '/auth/mfa/verify', pending).send({ code: wrong }).expect(401);
    expect(await events(user.id)).toContain('auth.mfa_failed');

    const full = await call(h, 'post', '/auth/mfa/verify', pending)
      .send({ code: currentCode(user.secret!) })
      .expect(200);
    await call(h, 'post', '/auth/password', sessionCookie(full))
      .send({ currentPassword: 'wrong-password-000', newPassword: 'a-new-password-789' })
      .expect(401);
    expect(await events(user.id)).toContain('auth.password_change_failed');
  });

  it('records a lock-out once, not once per refused request', async () => {
    const user = await createUser(h);
    for (let i = 0; i < 5; i++) await login(user.email, 'wrong-password-000').expect(401);
    const ids = [randomUUID(), randomUUID()];
    for (const id of ids) await login(user.email).set('x-request-id', id).expect(429);
    const found = await h.prisma.auditEvent.findMany({ where: { requestId: { in: ids } } });
    expect(found.map((e) => e.action)).toEqual(['auth.rate_limited']);
  });

  it('caps second-factor guessing over a day, not only per quarter hour', async () => {
    const user = await createUser(h, { mfa: true });
    const cookie = await signIn(h, user.email);
    const wrong = currentCode(user.secret!) === '000000' ? '111111' : '000000';
    const guess = () => call(h, 'post', '/auth/mfa/verify', cookie).send({ code: wrong });
    const { Redis } = await import('ioredis');
    const redis = new Redis(env.REDIS_URL);
    let refused = 0;
    for (let i = 0; i < 30 && refused === 0; i++) {
      await redis.del(`rl:mfa:${user.id}`); // as if the short window had passed
      if ((await guess()).status === 429) refused = i;
    }
    redis.disconnect();
    expect(refused).toBe(20);
  });
});

describe('recovery codes and branches', () => {
  it('issues 80-bit recovery codes', async () => {
    const user = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const cookie = await signIn(h, user.email);
    const enrol = await call(h, 'post', '/auth/mfa/enroll', cookie).expect(200);
    const done = await call(h, 'post', '/auth/mfa/confirm', cookie)
      .send({ code: currentCode(enrol.body.secret) })
      .expect(200);
    expect(done.body.recoveryCodes[0]).toMatch(/^([0-9a-f]{5}-){3}[0-9a-f]{5}$/);
    const stored = await h.prisma.recoveryCode.findMany({ where: { userId: user.id } });
    expect(stored.map((c) => c.codeHash)).toContain(
      sha256(done.body.recoveryCodes[0].replaceAll('-', '')),
    );
    expect(await events(user.id)).toContain('auth.mfa_enrollment_started');
  });

  it('cannot delete a branch that still has grants', async () => {
    const branch = await h.prisma.branch.create({
      data: { code: `T-${randomUUID().slice(0, 8)}`, name: 'Cơ sở giả lập' },
    });
    await createUser(h, { grants: [{ role: 'BRANCH_MANAGER', branchId: branch.id }] });
    await expect(h.prisma.branch.delete({ where: { id: branch.id } })).rejects.toThrow();
  });
});

describe('flood protection', () => {
  it('refuses requests beyond the per-address limit, except health checks', async () => {
    const limited = await startApp({ RATE_LIMIT_PER_MINUTE: 3 });
    try {
      await limited.clearRateLimits();
      const hit = () => call(limited, 'get', '/auth/me');
      for (let i = 0; i < 3; i++) await hit().expect(401);
      const refused = await hit().expect(429);
      expect(refused.body.code).toBe('RATE_LIMITED');
      await call(limited, 'get', '/health/live').expect(200);
    } finally {
      await limited.clearRateLimits();
      await limited.stop();
    }
  });
});
