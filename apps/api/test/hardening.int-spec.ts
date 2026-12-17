import { changePassword, type IdentityContext, resolveSession } from '@futuretech/backend-core';
import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, PASSWORD, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let ctx: IdentityContext;
beforeAll(async () => {
  h = await startApp();
  ctx = { prisma: h.prisma };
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
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    const actor = await actorOf(cookie);
    await h.prisma.session.updateMany({
      where: { userId: user.id },
      data: { revokedAt: new Date() },
    });
    await expect(
      changePassword(
        ctx,
        actor,
        { currentPassword: PASSWORD, newPassword: 'another-new-pass' },
        {},
      ),
    ).rejects.toThrow();
    expect(await h.prisma.session.count({ where: { userId: user.id, revokedAt: null } })).toBe(0);
  });
});

describe('role changes', () => {
  it('end the sessions of the account, so a stolen cookie gains nothing', async () => {
    const admin = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await call(h, 'put', `/users/${user.id}/roles`, await signInAs(h, admin))
      .send({ roles: [{ role: 'ADMIN', branchId: null }], version: 1 })
      .expect(200);
    await call(h, 'get', '/auth/me', cookie).expect(401);
  });
});

describe('failed attempts are visible', () => {
  it('records wrong current passwords', async () => {
    const user = await createUser(h);
    await call(h, 'post', '/auth/password', await signIn(h, user.email))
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
});

describe('branches', () => {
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
