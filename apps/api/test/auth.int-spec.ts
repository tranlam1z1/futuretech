import { createHash } from 'node:crypto';
import request from 'supertest';
import {
  call,
  createUser,
  currentCode,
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

describe('second factor', () => {
  it('is enrolled before a privileged account can work', async () => {
    const user = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const res = await login(user.email).expect(200, { nextStep: 'MFA_ENROLL' });
    const cookie = sessionCookie(res);

    const enrol = await call(h, 'post', '/auth/mfa/enroll', cookie).expect(200);
    expect(enrol.body.otpauthUrl).toContain(`secret=${enrol.body.secret}`);
    expect(enrol.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    const stored = await h.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.mfaSecret).not.toContain(enrol.body.secret);
    expect(stored.mfaEnabledAt).toBeNull();

    const confirm = (code: string) => call(h, 'post', '/auth/mfa/confirm', cookie).send({ code });
    await confirm('000000' === currentCode(enrol.body.secret) ? '111111' : '000000').expect(401);
    const done = await confirm(currentCode(enrol.body.secret)).expect(200);
    expect(done.body.recoveryCodes).toHaveLength(10);

    await me(cookie).expect(401);
    const profile = await me(sessionCookie(done)).expect(200);
    expect(profile.body.nextStep).toBeNull();
  });

  it('cannot be enrolled by an account that is not asked to', async () => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await call(h, 'post', '/auth/mfa/enroll', cookie).expect(403);
  });

  it('cannot be skipped or replaced by enrolled accounts', async () => {
    const user = await createUser(h, { mfa: true, mustChangePassword: true });
    const res = await login(user.email).expect(200, { nextStep: 'MFA_VERIFY' });
    const cookie = sessionCookie(res);
    await call(h, 'post', '/auth/mfa/enroll', cookie).expect(403);
    await call(h, 'post', '/auth/password', cookie)
      .send({ currentPassword: PASSWORD, newPassword })
      .expect(403);
  });

  it('refuses the same code twice', async () => {
    const user = await createUser(h, { mfa: true });
    const first = await signIn(h, user.email);
    const second = await signIn(h, user.email);
    const code = currentCode(user.secret!);
    await call(h, 'post', '/auth/mfa/verify', first).send({ code }).expect(200);
    await call(h, 'post', '/auth/mfa/verify', second).send({ code }).expect(401);
  });

  it('accepts a recovery code once', async () => {
    const user = await createUser(h, { mfa: true });
    await h.prisma.recoveryCode.create({
      data: {
        userId: user.id,
        codeHash: createHash('sha256').update('abcde12345abcde12345').digest('hex'),
      },
    });
    const use = async () =>
      call(h, 'post', '/auth/mfa/verify', await signIn(h, user.email)).send({
        code: 'ABCDE-12345-ABCDE-12345',
      });
    expect((await use()).status).toBe(200);
    expect((await use()).status).toBe(401);
  });

  it('limits guessing', async () => {
    const user = await createUser(h, { mfa: true });
    const cookie = await signIn(h, user.email);
    const wrong = currentCode(user.secret!) === '000000' ? '111111' : '000000';
    const guess = () => call(h, 'post', '/auth/mfa/verify', cookie).send({ code: wrong });
    for (let i = 0; i < 5; i++) await guess().expect(401);
    await guess().expect(429);
  });
});
