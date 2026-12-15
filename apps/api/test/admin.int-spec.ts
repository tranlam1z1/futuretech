import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  call,
  createUser,
  currentCode,
  type Harness,
  PASSWORD,
  sessionCookie,
  signIn,
  signInAs,
  startApp,
} from './support.js';

let h: Harness;
let admin: Awaited<ReturnType<typeof createUser>>;
let asAdmin: string;
let north: { id: string };
let south: { id: string };

const code = () => `T-${randomUUID().slice(0, 8)}`.toUpperCase();
const email = () => `${randomUUID()}@example.test`;
const newBranch = () => h.prisma.branch.create({ data: { code: code(), name: 'Cơ sở giả lập' } });
const login = (identifier: string, password: string) =>
  call(h, 'post', '/auth/login').send({ identifier, password });

beforeAll(async () => {
  h = await startApp();
  [north, south] = await Promise.all([newBranch(), newBranch()]);
  admin = await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true });
  asAdmin = await signInAs(h, admin);
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

const create = (body: object, cookie = asAdmin) => call(h, 'post', '/users', cookie).send(body);
const get = (path: string, cookie = asAdmin) => call(h, 'get', path, cookie);
const act = (id: string, action: string, cookie = asAdmin) =>
  call(h, 'post', `/users/${id}/${action}`, cookie);

describe('who may call what', () => {
  type Who = 'nobody' | 'manager' | 'director' | 'admin';
  const cookies = {} as Record<Who, string | undefined>;

  beforeAll(async () => {
    const [plain, manager, director] = await Promise.all([
      createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] }),
      createUser(h, { grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }] }),
      createUser(h, { grants: [{ role: 'DIRECTOR' }], mfa: true }),
    ]);
    cookies.nobody = await signIn(h, plain.email);
    cookies.manager = await signIn(h, manager.email);
    cookies.director = await signInAs(h, director);
    cookies.admin = asAdmin;
  });

  const id = randomUUID();
  it.each([
    ['get', '/users', { nobody: 403, manager: 200, director: 200, admin: 200 }],
    ['get', `/users/${id}`, { nobody: 403, manager: 404, director: 404, admin: 404 }],
    ['post', '/users', { nobody: 403, manager: 403, director: 403, admin: 400 }],
    ['patch', `/users/${id}`, { nobody: 403, manager: 403, director: 403, admin: 400 }],
    ['put', `/users/${id}/roles`, { nobody: 403, manager: 403, director: 403, admin: 400 }],
    ['post', `/users/${id}/disable`, { nobody: 403, manager: 403, director: 403, admin: 404 }],
    ['post', `/users/${id}/enable`, { nobody: 403, manager: 403, director: 403, admin: 404 }],
    [
      'post',
      `/users/${id}/reset-password`,
      { nobody: 403, manager: 403, director: 403, admin: 404 },
    ],
    ['post', `/users/${id}/reset-mfa`, { nobody: 403, manager: 403, director: 403, admin: 404 }],
    ['get', '/branches', { nobody: 403, manager: 200, director: 200, admin: 200 }],
    ['post', '/branches', { nobody: 403, manager: 403, director: 403, admin: 400 }],
    ['patch', `/branches/${id}`, { nobody: 403, manager: 403, director: 403, admin: 400 }],
    ['get', '/audit-events', { nobody: 403, manager: 403, director: 200, admin: 200 }],
  ] as const)('%s %s', async (method, path, expected) => {
    await call(h, method, path).expect(401);
    for (const [who, status] of Object.entries(expected)) {
      const res = await call(h, method, path, cookies[who as Who]);
      expect([who, res.status]).toEqual([who, status]);
    }
  });

  it('refuses a privileged account that has not finished signing in', async () => {
    const user = await createUser(h, { grants: [{ role: 'ADMIN' }] });
    const res = await get('/users', await signIn(h, user.email)).expect(403);
    expect(res.body.code).toBe('STEP_REQUIRED');
  });

  it('answers a malformed id with 400, not 500', async () => {
    await get('/users/not-a-uuid').expect(400);
  });
});

describe('accounts', () => {
  it('are created with a one-time password that must be changed', async () => {
    const address = email();
    const res = await create({
      name: 'Giáo viên giả lập',
      email: address,
      roles: [{ role: 'TEACHER', branchId: north.id }],
    }).expect(201);
    const { user, temporaryPassword } = res.body;
    expect(temporaryPassword.length).toBeGreaterThanOrEqual(16);
    expect(user).toMatchObject({ email: address, mustChangePassword: true, disabled: false });
    expect(JSON.stringify(user)).not.toMatch(/passwordHash|mfaSecret/);

    await login(address, temporaryPassword).expect(200, { nextStep: 'PASSWORD_CHANGE' });

    const events = await h.prisma.auditEvent.findMany({ where: { objectId: user.id } });
    expect(events.map((e) => e.action)).toContain('user.created');
    expect(events[0]!.actorId).toBeDefined();
    expect(JSON.stringify(events)).not.toContain(temporaryPassword);
    expect(JSON.stringify(events)).not.toContain(address);
  });

  it('cannot share an email or phone, however it is written', async () => {
    const existing = await createUser(h);
    const roles: never[] = [];
    await create({ name: 'A', email: existing.email.toUpperCase(), roles }).expect(409);
    const res = await create({ name: 'A', phone: `0${existing.phone.slice(3)}`, roles });
    expect([res.status, res.body.code]).toEqual([409, 'DUPLICATE_ACCOUNT']);
  });

  it.each([
    ['no email or phone', {}],
    ['a branch role without a branch', { roles: [{ role: 'TEACHER', branchId: null }] }],
    ['an org role tied to a branch', { roles: [{ role: 'ADMIN', branchId: 'NORTH' }] }],
    ['an unknown branch', { roles: [{ role: 'TEACHER', branchId: randomUUID() }] }],
  ])('are refused with %s', async (name, extra) => {
    const roles = (extra as { roles?: { role: string; branchId: string | null }[] }).roles ?? [];
    await create({
      name: 'A',
      ...(name === 'no email or phone' ? {} : { email: email() }),
      roles: roles.map((r) => (r.branchId === 'NORTH' ? { ...r, branchId: north.id } : r)),
    }).expect(400);
  });

  it('are listed with search and paging', async () => {
    const marker = randomUUID();
    for (let i = 0; i < 3; i++) {
      await create({ name: `${marker} ${i}`, email: email(), roles: [] }).expect(201);
    }
    const res = await get(`/users?search=${marker}&pageSize=2&page=2`).expect(200);
    expect(res.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(res.body.items).toHaveLength(1);
    await get('/users?pageSize=1000').expect(400);
  });

  it('outside a manager branch do not exist for that manager', async () => {
    const manager = await createUser(h, {
      grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }],
    });
    const [mine, theirs] = await Promise.all([
      createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] }),
      createUser(h, { grants: [{ role: 'TEACHER', branchId: south.id }] }),
    ]);
    const cookie = await signIn(h, manager.email);
    await get(`/users/${mine.id}`, cookie).expect(200);
    await get(`/users/${theirs.id}`, cookie).expect(404);
    const res = await get('/users?pageSize=100', cookie).expect(200);
    const ids = res.body.items.map((u: { id: string }) => u.id);
    expect(ids).toContain(mine.id);
    expect(ids).not.toContain(theirs.id);

    const branches = await get('/branches?pageSize=100', cookie).expect(200);
    expect(branches.body.items.map((b: { id: string }) => b.id)).toEqual([north.id]);
  });

  it('reject an edit made from a stale copy', async () => {
    const user = await createUser(h);
    const edit = (name: string) =>
      call(h, 'patch', `/users/${user.id}`, asAdmin).send({
        name,
        email: user.email,
        phone: user.phone,
        version: 1,
      });
    await edit('First').expect(200);
    const res = await edit('Second').expect(409);
    expect(res.body.code).toBe('STALE_VERSION');
  });

  it('lose access at once when disabled and regain it when enabled', async () => {
    const user = await createUser(h);
    const cookie = await signIn(h, user.email);
    await act(user.id, 'disable').expect(200);
    await get('/auth/me', cookie).expect(401);
    await login(user.email, PASSWORD).expect(401);
    await act(user.id, 'enable').expect(200);
    await get('/auth/me', cookie).expect(401);
    await login(user.email, PASSWORD).expect(200);
  });

  it('are downgraded or upgraded at the next request', async () => {
    const user = await createUser(h, {
      grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }],
    });
    const cookie = await signIn(h, user.email);
    await get('/users', cookie).expect(200);
    const setRoles = (roles: object[], version: number) =>
      call(h, 'put', `/users/${user.id}/roles`, asAdmin).send({ roles, version });

    await setRoles([], 1).expect(200);
    await get('/users', cookie).expect(401);
    await setRoles([{ role: 'ADMIN', branchId: null }], 2).expect(200);
    const res = await get('/users', await signIn(h, user.email)).expect(403);
    expect(res.body.code).toBe('STEP_REQUIRED');
    await setRoles([], 2).expect(409);
  });

  it('can have the password and second factor reset by an admin', async () => {
    const user = await createUser(h, { grants: [{ role: 'DIRECTOR' }], mfa: true });
    const cookie = await signInAs(h, user);

    const res = await act(user.id, 'reset-password').expect(200);
    await get('/auth/me', cookie).expect(401);
    await login(user.email, PASSWORD).expect(401);
    await login(user.email, res.body.temporaryPassword).expect(200, { nextStep: 'MFA_VERIFY' });

    await act(user.id, 'reset-mfa').expect(204);
    await login(user.email, res.body.temporaryPassword).expect(200, {
      nextStep: 'PASSWORD_CHANGE',
    });
  });

  it('cannot disable, re-role or reset themselves', async () => {
    for (const action of ['disable', 'reset-password', 'reset-mfa']) {
      const res = await act(admin.id, action);
      expect([action, res.status, res.body.code]).toEqual([action, 403, 'SELF_CHANGE']);
    }
    await call(h, 'put', `/users/${admin.id}/roles`, asAdmin)
      .send({ roles: [], version: 1 })
      .expect(403);
  });

  it('never leave the organisation without an active admin', async () => {
    const [a, b] = await Promise.all([
      createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true }),
      createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true }),
    ]);
    const [cookieA, cookieB] = [await signInAs(h, a), await signInAs(h, b)];
    // Test database only: leave exactly these two as active admins.
    await h.prisma.user.updateMany({
      where: { id: { notIn: [a.id, b.id] }, grants: { some: { role: 'ADMIN' } } },
      data: { disabledAt: new Date() },
    });
    try {
      const results = await Promise.all([
        act(b.id, 'disable', cookieA),
        act(a.id, 'disable', cookieB),
      ]);
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      const active = await h.prisma.user.count({
        where: { disabledAt: null, grants: { some: { role: 'ADMIN' } } },
      });
      expect(active).toBe(1);
    } finally {
      await h.prisma.user.update({ where: { id: admin.id }, data: { disabledAt: null } });
      const pending = await signIn(h, admin.email);
      const res = await call(h, 'post', '/auth/mfa/verify', pending).send({
        code: currentCode(admin.secret!, 1),
      });
      asAdmin = sessionCookie(res);
    }
  });
});

describe('branches and audit log', () => {
  const branch = (body: object) => call(h, 'post', '/branches', asAdmin).send(body);

  it('are added without code changes, with unique codes and versioned edits', async () => {
    const value = code();
    const res = await branch({ code: value.toLowerCase(), name: 'Cơ sở mới' }).expect(201);
    expect(res.body).toMatchObject({ code: value, active: true, version: 1 });
    await branch({ code: value, name: 'Trùng' }).expect(409);

    const patch = (version: number) =>
      call(h, 'patch', `/branches/${res.body.id}`, asAdmin).send({
        name: 'Đổi tên',
        active: false,
        version,
      });
    await patch(1).expect(200);
    await patch(1).expect(409);
    await create({
      name: 'A',
      email: email(),
      roles: [{ role: 'TEACHER', branchId: res.body.id }],
    }).expect(400);

    const audit = await get(`/audit-events?objectId=${res.body.id}&pageSize=1`).expect(200);
    expect(audit.body.total).toBe(2);
    expect(audit.body.items[0]).toMatchObject({ action: 'branch.updated', actorId: admin.id });
    expect(audit.body.items[0].requestId).toEqual(expect.any(String));
  });

  it('document request bodies in OpenAPI', async () => {
    const res = await request(h.server).get('/api/docs-json').expect(200);
    const doc = res.body;
    const body = doc.paths['/api/v1/users'].post.requestBody.content['application/json'].schema;
    expect(Object.keys(body.properties)).toEqual(
      expect.arrayContaining(['name', 'email', 'phone', 'roles']),
    );
  });
});
