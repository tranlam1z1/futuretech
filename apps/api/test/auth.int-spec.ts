import { createHash } from 'node:crypto';
import request from 'supertest';
import {
  call,
  createUser,
  type Harness,
  PASSWORD,
  sessionCookie,
  signIn,
  startApp,
} from './support.js';

let h: Harness;
beforeAll(async () => {
  h = await startApp();
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

const login = (identifier: string, password = PASSWORD) =>
  call(h, 'post', '/auth/login').send({ identifier, password });
const me = (cookie: string) => call(h, 'get', '/auth/me', cookie);
const tokenHash = (cookie: string) =>
  createHash('sha256').update(cookie.split('=')[1]!).digest('hex');
const newPassword = 'a-different-password-456';

describe('sign in', () => {
  it('issues a hardened cookie and stores only its hash', async () => {
    const user = await createUser(h, { grants: [{ role: 'EDITOR' }] });
    const res = await login(user.email).expect(200, { nextStep: null });

    const header = String(res.headers['set-cookie']);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Lax/);
    expect(header).toMatch(/Path=\//);
    expect(res.headers['cache-control']).toBe('no-store');

    const cookie = sessionCookie(res);
    const sessions = await h.prisma.session.findMany({ where: { userId: user.id } });
    expect(sessions.map((s) => s.tokenHash)).toEqual([tokenHash(cookie)]);

    const profile = await me(cookie).expect(200);
    expect(profile.body).toMatchObject({
      id: user.id,
      roles: [{ role: 'EDITOR', branchId: null }],
      permissions: ['cms:read', 'cms:author'],
      nextStep: null,
    });
  });

  it('answers wrong password, unknown and disabled accounts identically', async () => {
    const user = await createUser(h);
    const disabled = await createUser(h, { disabled: true });
    const responses = [
      await login(user.email, 'wrong-password-000'),
      await login('nobody@example.test'),
      await login(disabled.email),
    ];
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect({ ...res.body, requestId: '' }).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Thông tin đăng nhập không đúng',
        requestId: '',
        details: [],
      });
    }
  });

  it('accepts any written form of the same phone or email', async () => {
    const user = await createUser(h);
    await login(`0${user.phone.slice(3)}`).expect(200);
    await login(`  ${user.email.toUpperCase()} `).expect(200);
  });

  it.each([undefined, 'https://evil.example'])('refuses origin %s', async (origin) => {
    const user = await createUser(h);
    const test = request(h.server).post('/api/v1/auth/login');
    if (origin) test.set('Origin', origin);
    const res = await test.send({ identifier: user.email, password: PASSWORD }).expect(403);
    expect(res.body.code).toBe('BAD_ORIGIN');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('names the invalid fields', async () => {
    const res = await call(h, 'post', '/auth/login').send({ identifier: '' }).expect(400);
    expect(res.body.details.map((d: { field: string }) => d.field).sort()).toEqual([
      'identifier',
      'password',
    ]);
  });

  it('locks one identifier after five failures without locking others', async () => {
    const user = await createUser(h);
    const other = await createUser(h);
    for (let i = 0; i < 5; i++) await login(user.email, 'wrong-password-000').expect(401);
    const res = await login(user.email).expect(429);
    expect(res.body.code).toBe('RATE_LIMITED');
    await login(other.email).expect(200);
  });
});

describe('sessions', () => {
  it('rejects a missing or forged cookie', async () => {
    await call(h, 'get', '/auth/me').expect(401);
    await me('ft_session=forged').expect(401);
  });

  it('ends on sign out', async () => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await call(h, 'post', '/auth/logout', cookie).expect(204);
    await me(cookie).expect(401);
  });

  it.each([
    ['idle for over an hour', { lastSeenAt: new Date(Date.now() - 61 * 60_000) }],
    ['past its absolute lifetime', { expiresAt: new Date(Date.now() - 1000) }],
    ['revoked', { revokedAt: new Date() }],
  ])('is refused when %s', async (_name, data) => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await h.prisma.session.update({ where: { tokenHash: tokenHash(cookie) }, data });
    await me(cookie).expect(401);
  });

  it('dies with the account', async () => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await h.prisma.user.update({ where: { id: user.id }, data: { disabledAt: new Date() } });
    await me(cookie).expect(401);
  });
});

describe('forced password change', () => {
  const change = (cookie: string, currentPassword: string, next: string) =>
    call(h, 'post', '/auth/password', cookie).send({ currentPassword, newPassword: next });

  it('is required, validated and rotates every session', async () => {
    const user = await createUser(h, { mustChangePassword: true });
    const other = await signIn(h, user.email);
    const res = await login(user.email).expect(200, { nextStep: 'PASSWORD_CHANGE' });
    const cookie = sessionCookie(res);

    await change(cookie, 'wrong-password-000', newPassword).expect(401);
    await change(cookie, PASSWORD, 'short').expect(400);
    await change(cookie, PASSWORD, PASSWORD).expect(400);
    await change(cookie, PASSWORD, user.email).expect(400);

    const changed = await change(cookie, PASSWORD, newPassword).expect(200, { nextStep: null });
    await me(cookie).expect(401);
    await me(other).expect(401);
    await me(sessionCookie(changed)).expect(200);
    await login(user.email).expect(401);
    await login(user.email, newPassword).expect(200);

    const audit = await h.prisma.auditEvent.findMany({ where: { objectId: user.id } });
    expect(audit.map((e) => e.action)).toContain('auth.password_changed');
    expect(JSON.stringify(audit)).not.toContain(newPassword);
    expect(JSON.stringify(audit)).not.toContain(user.email);
  });
});

describe('privileged accounts', () => {
  it('work after the password alone', async () => {
    const user = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const res = await login(user.email).expect(200, { nextStep: null });
    await call(h, 'get', '/users', sessionCookie(res)).expect(200);
  });
});
