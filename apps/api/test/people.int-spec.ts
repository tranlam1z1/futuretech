import { randomInt, randomUUID } from 'node:crypto';
import {
  call,
  createUser,
  type Harness,
  PASSWORD,
  sessionCookie,
  signIn,
  signInAs,
  startApp,
} from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asNorth: string; // academic staff of the north branch
let asSouth: string;

const newBranch = () =>
  h.prisma.branch.create({
    data: { code: `T-${randomUUID().slice(0, 8)}`, name: 'Cơ sở giả lập' },
  });
const phone = () => `+849${randomInt(10_000_000, 99_999_999)}`;
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const login = (identifier: string, password: string) =>
  call(h, 'post', '/auth/login').send({ identifier, password });

const studentBody = (branchId: string, extra: object = {}) => ({
  name: `Học viên ${randomUUID().slice(0, 8)}`,
  birthDate: '2016-05-20',
  school: 'Tiểu học giả lập',
  branchId,
  ...extra,
});
async function newStudent(branchId = north.id, cookie = asAdmin) {
  const res = await post('/students', cookie, studentBody(branchId)).expect(201);
  return res.body as { id: string; code: string; name: string; version: number };
}

/** Adds a guardian to a student and returns the link. */
async function addGuardian(studentId: string, number = phone(), cookie = asAdmin) {
  const res = await post(`/students/${studentId}/guardians`, cookie, {
    name: 'Phụ huynh giả lập',
    phone: number,
    relationship: 'MOTHER',
  }).expect(201);
  const links = res.body.guardians as {
    linkId: string;
    guardianId: string;
    phone: string;
    verified: boolean;
  }[];
  return links.find((link) => link.phone === number)!;
}

/** A parent who has signed in and chosen a password, with one verified child. */
async function parentOf(studentId: string) {
  const link = await addGuardian(studentId);
  await post(`/guardian-links/${link.linkId}/verify`, asAdmin).expect(200);
  const issued = await post(`/guardians/${link.guardianId}/account`, asAdmin).expect(200);
  const password = 'parent-password-123';
  const first = await login(link.phone, issued.body.temporaryPassword).expect(200, {
    nextStep: 'PASSWORD_CHANGE',
  });
  const changed = await post('/auth/password', sessionCookie(first), {
    currentPassword: issued.body.temporaryPassword,
    newPassword: password,
  }).expect(200);
  return { ...link, cookie: sessionCookie(changed) };
}

beforeAll(async () => {
  h = await startApp();
  [north, south] = await Promise.all([newBranch(), newBranch()]);
  const admin = await createUser(h, { grants: [{ role: 'ADMIN' }] });
  asAdmin = await signInAs(h, admin);
  const a = await createUser(h, { grants: [{ role: 'ACADEMIC', branchId: north.id }] });
  const b = await createUser(h, { grants: [{ role: 'ADMISSIONS', branchId: south.id }] });
  asNorth = await signIn(h, a.email);
  asSouth = await signIn(h, b.email);
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('student profiles', () => {
  it('get an internal code and keep the CRM fields', async () => {
    const res = await post(
      '/students',
      asNorth,
      studentBody(north.id, { grade: '4A', interests: 'Robot', abilities: 'Scratch' }),
    ).expect(201);
    expect(res.body.code).toMatch(/^HV-\d{6,}$/);
    expect(res.body).toMatchObject({ birthDate: '2016-05-20', grade: '4A', active: true });

    const events = await h.prisma.auditEvent.findMany({ where: { objectId: res.body.id } });
    expect(events.map((e) => e.action)).toEqual(['student.created']);
    expect(JSON.stringify(events)).not.toContain(res.body.name);
  });

  it.each([
    ['a future birth date', { birthDate: '2999-01-01' }],
    ['an impossible date', { birthDate: '2016-02-30' }],
    ['no name', { name: ' ' }],
  ])('are refused with %s', async (_name, extra) => {
    await post('/students', asAdmin, studentBody(north.id, extra)).expect(400);
  });

  it('are searchable, paged and editable with a version', async () => {
    const student = await newStudent();
    const found = await get(`/students?search=${student.code}`, asNorth).expect(200);
    expect(found.body.items.map((s: { id: string }) => s.id)).toEqual([student.id]);

    const edit = () =>
      call(h, 'patch', `/students/${student.id}`, asNorth).send({
        ...studentBody(north.id),
        active: true,
        version: 1,
      });
    await edit().expect(200);
    await edit().expect(409);
  });

  it('of another branch do not exist for a staff member', async () => {
    const theirs = await newStudent(south.id);
    const link = await addGuardian(theirs.id);
    await get(`/students/${theirs.id}`, asNorth).expect(404);
    await call(h, 'patch', `/students/${theirs.id}`, asNorth)
      .send({ ...studentBody(north.id), active: true, version: 1 })
      .expect(404);
    await post(`/students/${theirs.id}/guardians`, asNorth, {
      name: 'A',
      phone: phone(),
      relationship: 'OTHER',
    }).expect(404);
    await post(`/guardian-links/${link.linkId}/verify`, asNorth).expect(404);
    await post(`/guardian-links/${link.linkId}/revoke`, asNorth).expect(404);
    await post(`/guardians/${link.guardianId}/account`, asNorth).expect(404);
    await call(h, 'patch', `/guardians/${link.guardianId}`, asNorth)
      .send({ name: 'x', phone: phone(), version: 1 })
      .expect(404);
    await post(`/students/${theirs.id}/sign-in-code`, asNorth).expect(404);
    await post(`/students/${theirs.id}/sign-in-code/revoke`, asNorth).expect(404);

    const list = await get('/students?pageSize=100', asNorth).expect(200);
    expect(list.body.items.map((s: { id: string }) => s.id)).not.toContain(theirs.id);
    await post('/students', asNorth, studentBody(south.id)).expect(403);
    await get(`/students/${theirs.id}`, asSouth).expect(200);
  });

  it('are closed to roles without the duty', async () => {
    const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
    const director = await createUser(h, { grants: [{ role: 'DIRECTOR' }] });
    const asDirector = await signInAs(h, director);
    await get('/students', await signIn(h, teacher.email)).expect(403);
    await get('/students', asDirector).expect(200);
    await post('/students', asDirector, studentBody(north.id)).expect(403);
    await call(h, 'get', '/students').expect(401);
  });
});

describe('guardians', () => {
  it('are one record per phone, shared by their children', async () => {
    const [first, second] = [await newStudent(), await newStudent()];
    const number = phone();
    const a = await addGuardian(first.id, number);
    const res = await post(`/students/${second.id}/guardians`, asAdmin, {
      name: 'Tên khác',
      useExisting: true,
      phone: `0${number.slice(3)}`,
      relationship: 'MOTHER',
    }).expect(201);
    expect(res.body.guardians[0]).toMatchObject({ guardianId: a.guardianId, verified: false });
    expect(res.body.guardians[0].name).toBe('Phụ huynh giả lập');
  });

  it('get an account only after the link is verified, with the parent role only', async () => {
    const student = await newStudent();
    const link = await addGuardian(student.id);
    const account = () => post(`/guardians/${link.guardianId}/account`, asNorth);
    expect((await account().expect(409)).body.code).toBe('NOT_VERIFIED');
    await post(`/guardian-links/${link.linkId}/verify`, asNorth).expect(200);
    const res = await account().expect(200);
    expect(res.body.temporaryPassword).toEqual(expect.any(String));
    await account().expect(409);

    const user = await h.prisma.user.findUniqueOrThrow({
      where: { phone: link.phone },
      include: { grants: true },
    });
    expect([user.kind, user.grants.map((g) => g.role)]).toEqual(['PARENT', ['PARENT']]);
    const events = await h.prisma.auditEvent.findMany({ where: { objectId: link.guardianId } });
    expect(JSON.stringify(events)).not.toContain(link.phone);
  });

  it('cannot take over an existing staff account unless an admin links it', async () => {
    const staff = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
    const student = await newStudent();
    const link = await addGuardian(student.id, staff.phone);
    await post(`/guardian-links/${link.linkId}/verify`, asNorth).expect(200);
    const refused = await post(`/guardians/${link.guardianId}/account`, asNorth).expect(409);
    expect(refused.body.code).toBe('ACCOUNT_EXISTS');

    await post(`/guardians/${link.guardianId}/account`, asAdmin, {
      attachExisting: true,
    }).expect(200, { temporaryPassword: null });
    const me = await get('/auth/me', await signIn(h, staff.email)).expect(200);
    expect(me.body.permissions).toContain('children:read');
  });
});

describe('parent portal', () => {
  it('shows each parent their own verified children and nothing else', async () => {
    const [mine, sibling, other] = [await newStudent(), await newStudent(), await newStudent()];
    const parentA = await parentOf(mine.id);
    const parentB = await parentOf(other.id);
    const second = await addGuardian(sibling.id, parentA.phone);
    const children = async () =>
      (await get('/me/children', parentA.cookie).expect(200)).body.items.map(
        (c: { id: string }) => c.id,
      );

    expect(await children()).toEqual([mine.id]); // the new link is not verified yet
    await get(`/me/children/${sibling.id}`, parentA.cookie).expect(404);
    await post(`/guardian-links/${second.linkId}/verify`, asAdmin).expect(200);
    expect((await children()).sort()).toEqual([mine.id, sibling.id].sort());

    await get(`/me/children/${other.id}`, parentA.cookie).expect(404);
    await get(`/me/children/${mine.id}`, parentB.cookie).expect(404);
    await get(`/students/${mine.id}`, parentA.cookie).expect(403);

    await post(`/guardian-links/${second.linkId}/revoke`, asAdmin).expect(200);
    expect(await children()).toEqual([mine.id]);
    await get(`/me/children/${sibling.id}`, parentA.cookie).expect(404);

    await call(h, 'patch', `/students/${mine.id}`, asAdmin)
      .send({ ...studentBody(north.id), active: false, version: 1 })
      .expect(200);
    expect(await children()).toEqual([]);
  });

  it('is not open to staff', async () => {
    await get('/me/children', asNorth).expect(403);
    await get('/me/student', asNorth).expect(403);
  });
});

describe('student sign-in code', () => {
  const issue = async (id: string, cookie = asNorth) =>
    (await post(`/students/${id}/sign-in-code`, cookie).expect(200)).body as {
      code: string;
      qrDataUrl: string;
      expiresAt: string;
    };
  const enter = (code: string) => call(h, 'post', '/auth/student').send({ code });
  const refusal = { code: 'INVALID_CODE', message: 'Mã không đúng hoặc đã hết hạn' };

  it('signs a child in once, to their own profile only', async () => {
    const student = await newStudent();
    const issued = await issue(student.id);
    expect(issued.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    const minutes = (Date.parse(issued.expiresAt) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(9);
    expect(minutes).toBeLessThanOrEqual(10);

    const res = await enter(issued.code.toLowerCase().replace('-', ' ')).expect(200);
    const cookie = sessionCookie(res);
    const own = await get('/me/student', cookie).expect(200);
    expect(own.body.id).toBe(student.id);
    await get('/students', cookie).expect(403);
    await get('/me/children', cookie).expect(403);
    await post('/auth/password', cookie, {
      currentPassword: PASSWORD,
      newPassword: 'a-new-password-789',
    }).expect(401);

    expect((await enter(issued.code).expect(401)).body).toMatchObject(refusal);
    const session = await h.prisma.session.findFirstOrThrow({
      where: { user: { student: { id: student.id } } },
    });
    expect(session.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(2 * 60 * 60_000);
    const events = await h.prisma.auditEvent.findMany({ where: { objectId: student.id } });
    expect(JSON.stringify(events)).not.toContain(issued.code);
  });

  it('is refused when expired, replaced, revoked or for an archived student', async () => {
    const student = await newStudent();
    const expired = await issue(student.id);
    await h.prisma.studentCode.updateMany({
      where: { studentId: student.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await enter(expired.code).expect(401);

    const old = await issue(student.id);
    const latest = await issue(student.id);
    await enter(old.code).expect(401);
    const cookie = sessionCookie(await enter(latest.code).expect(200));

    const unused = await issue(student.id);
    await post(`/students/${student.id}/sign-in-code/revoke`, asNorth).expect(204);
    await enter(unused.code).expect(401);
    await get('/me/student', cookie).expect(401);

    const before = await issue(student.id);
    await call(h, 'patch', `/students/${student.id}`, asAdmin)
      .send({ ...studentBody(north.id), active: false, version: 1 })
      .expect(200);
    expect((await enter(before.code).expect(401)).body).toMatchObject(refusal);
    await post(`/students/${student.id}/sign-in-code`, asNorth).expect(409);
  });

  it('cannot be guessed at speed', async () => {
    for (let i = 0; i < 20; i++) await enter(`AAAAA-AAA${10 + i}`).expect(401);
    await enter('AAAAA-AAAAA').expect(429);
  });

  it('never appears in account administration or gains a role', async () => {
    const student = await newStudent();
    await issue(student.id);
    const { userId } = await h.prisma.student.findUniqueOrThrow({ where: { id: student.id } });
    await get(`/users/${userId}`, asAdmin).expect(404);
    await call(h, 'put', `/users/${userId}/roles`, asAdmin)
      .send({ roles: [{ role: 'ADMIN', branchId: null }], version: 1 })
      .expect(404);
    await post(`/users/${userId}/reset-password`, asAdmin).expect(404);
    const list = await get(`/users?search=${encodeURIComponent(student.name)}`, asAdmin).expect(
      200,
    );
    expect(list.body.total).toBe(0);
    await post('/users', asAdmin, {
      name: 'A',
      email: `${randomUUID()}@example.test`,
      roles: [{ role: 'STUDENT', branchId: null }],
    }).expect(400);
  });
});

describe('one family across branches', () => {
  /** A parent verified at the north branch, without an account yet. */
  async function northFamily() {
    const child = await newStudent(north.id);
    const link = await addGuardian(child.id);
    await post(`/guardian-links/${link.linkId}/verify`, asNorth).expect(200);
    return { child, link };
  }
  const attach = (studentId: string, number: string, cookie: string, extra: object = {}) =>
    post(`/students/${studentId}/guardians`, cookie, {
      name: 'Tên do cơ sở nam nhập',
      phone: number,
      relationship: 'OTHER',
      ...extra,
    });
  const rename = (guardianId: string, cookie: string, body: object) =>
    call(h, 'patch', `/guardians/${guardianId}`, cookie).send({
      name: 'Phụ huynh giả lập',
      version: 1,
      ...body,
    });

  it('asks before reusing a record under another name, without revealing it', async () => {
    const { link } = await northFamily();
    const theirs = await newStudent(south.id);
    const refused = await attach(theirs.id, link.phone, asSouth).expect(409);
    expect(refused.body.code).toBe('GUARDIAN_EXISTS');
    expect(JSON.stringify(refused.body)).not.toContain('Phụ huynh giả lập');

    const res = await attach(theirs.id, link.phone, asSouth, { useExisting: true }).expect(201);
    expect(res.body.guardians[0]).toMatchObject({ name: '', email: null, hasAccount: false });
  });

  it('does not let another branch take the account or edit the record', async () => {
    const { link } = await northFamily();
    const theirs = await newStudent(south.id);
    await attach(theirs.id, link.phone, asSouth, { useExisting: true }).expect(201);
    const account = () => post(`/guardians/${link.guardianId}/account`, asSouth);

    expect((await account().expect(409)).body.code).toBe('NOT_VERIFIED');
    const own = await h.prisma.guardianLink.findFirstOrThrow({
      where: { studentId: theirs.id },
    });
    await post(`/guardian-links/${own.id}/verify`, asSouth).expect(200);
    expect((await account().expect(409)).body.code).toBe('OTHER_BRANCH');
    const edit = await rename(link.guardianId, asSouth, { phone: phone() }).expect(409);
    expect(edit.body.code).toBe('OTHER_BRANCH');
    await post(`/guardians/${link.guardianId}/account`, asAdmin).expect(200);
  });

  it('asks for a new check when the phone or email changes', async () => {
    const { child, link } = await northFamily();
    await rename(link.guardianId, asNorth, { phone: phone() }).expect(204);
    const res = await get(`/students/${child.id}`, asNorth).expect(200);
    expect(res.body.guardians[0].verified).toBe(false);
  });

  it('cuts the old login when the number of an account holder changes', async () => {
    const child = await newStudent();
    const parent = await parentOf(child.id);
    const record = await h.prisma.guardian.findUniqueOrThrow({
      where: { id: parent.guardianId },
    });
    await rename(parent.guardianId, asAdmin, { phone: phone(), version: record.version }).expect(
      204,
    );
    await get('/me/children', parent.cookie).expect(401);
    await login(parent.phone, 'parent-password-123').expect(401);
    const after = await h.prisma.guardian.findUniqueOrThrow({ where: { id: parent.guardianId } });
    expect(after.userId).toBeNull();
  });

  it('never picks an account by email, and attaches one only after a named confirmation', async () => {
    const staff = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
    const child = await newStudent();
    const byEmail = await post(`/students/${child.id}/guardians`, asAdmin, {
      name: 'Người khác',
      phone: phone(),
      email: staff.email,
      relationship: 'OTHER',
    }).expect(201);
    const link = byEmail.body.guardians[0];
    await post(`/guardian-links/${link.linkId}/verify`, asAdmin).expect(200);
    const taken = await post(`/guardians/${link.guardianId}/account`, asAdmin).expect(409);
    expect(taken.body.code).toBe('EMAIL_TAKEN');

    const other = await newStudent();
    const byPhone = await addGuardian(other.id, staff.phone);
    await post(`/guardian-links/${byPhone.linkId}/verify`, asAdmin).expect(200);
    const session = await signIn(h, staff.email);
    const ask = await post(`/guardians/${byPhone.guardianId}/account`, asAdmin).expect(409);
    expect(ask.body).toMatchObject({
      code: 'ATTACH_CONFIRM',
      details: [{ accountName: 'Người dùng giả lập' }],
    });
    await get('/auth/me', session).expect(200);
    await post(`/guardians/${byPhone.guardianId}/account`, asAdmin, {
      attachExisting: true,
    }).expect(200, { temporaryPassword: null });
    await get('/auth/me', session).expect(401); // gained a role: sign in again

    // The same account cannot silently become a second guardian.
    const third = await newStudent();
    const number = phone();
    const again = await addGuardian(third.id, number);
    await h.prisma.user.update({ where: { id: staff.id }, data: { phone: number } });
    await post(`/guardian-links/${again.linkId}/verify`, asAdmin).expect(200);
    const clash = await post(`/guardians/${again.guardianId}/account`, asAdmin, {
      attachExisting: true,
    }).expect(409);
    expect(clash.body.code).toBe('ACCOUNT_EXISTS');
  });

  it('keeps only one code alive when two are requested at once', async () => {
    const student = await newStudent();
    await post(`/students/${student.id}/sign-in-code`, asNorth).expect(200);
    await Promise.all(
      Array.from({ length: 4 }, () =>
        post(`/students/${student.id}/sign-in-code`, asNorth).expect(200),
      ),
    );
    const live = await h.prisma.studentCode.count({
      where: { studentId: student.id, revokedAt: null, usedAt: null },
    });
    expect(live).toBe(1);
  });

  it('cuts codes and sessions when a student moves to another branch', async () => {
    const student = await newStudent();
    const issued = await post(`/students/${student.id}/sign-in-code`, asNorth).expect(200);
    await call(h, 'patch', `/students/${student.id}`, asAdmin)
      .send({ ...studentBody(south.id), active: true, version: 1 })
      .expect(200);
    await call(h, 'post', '/auth/student').send({ code: issued.body.code }).expect(401);
  });
});

describe('one-tap re-enrolment', () => {
  it('queues one request for a suggested course of the own child only', async () => {
    const program = await post('/programs', asAdmin, {
      code: `P-${randomUUID().slice(0, 8)}`,
      name: 'Lộ trình',
      area: 'R',
    }).expect(201);
    await post('/courses', asAdmin, {
      programId: program.body.id,
      code: `C-${randomUUID().slice(0, 8)}`,
      name: 'Khóa gợi ý',
      level: 1,
      ageMin: 3,
      ageMax: 18,
    }).expect(201);
    const child = await newStudent();
    const other = await newStudent();
    const parent = await parentOf(child.id);
    const list = await get(`/me/children/${child.id}/suggestions`, parent.cookie).expect(200);
    const courseId = (list.body.items as { id: string }[])[0]!.id;
    const send = (id: string, course = courseId) =>
      post(`/me/children/${id}/reenroll`, parent.cookie, { courseId: course });

    await send(child.id).expect(204);
    await send(child.id).expect(204);
    await send(other.id).expect(404);
    await send(child.id, randomUUID()).expect(400);

    await expect(h.prisma.ticket.count({ where: { studentId: child.id } })).resolves.toBe(1);
  });
});

describe('consent to public photos (Q07, D-065)', () => {
  const put = (path: string, cookie: string, body: object) =>
    call(h, 'put', path, cookie).send(body);
  let asEditor: string;
  beforeAll(async () => {
    asEditor = await signInAs(h, await createUser(h, { grants: [{ role: 'EDITOR' }] }));
  });
  const media = (studentIds: string[]) =>
    post('/cms/media', asEditor, {
      fileName: 'lop.jpg',
      mimeType: 'image/jpeg',
      size: 1000,
      alt: 'Giờ học',
      studentIds,
    });

  it('starts at no, is given by a verified parent, and is checked before a photo goes up', async () => {
    const child = await newStudent();
    const other = await newStudent();
    const parent = await parentOf(child.id);
    expect(
      (await get(`/me/children/${child.id}/consents`, parent.cookie).expect(200)).body,
    ).toMatchObject({ granted: false, history: [] });
    expect((await media([child.id])).status).toBe(400);
    const search = `/cms/consented-students?q=${encodeURIComponent(child.name)}`;
    expect((await get(search, asEditor).expect(200)).body.items).toEqual([]);

    await put(`/me/children/${other.id}/consents/public-media`, parent.cookie, {
      granted: true,
    }).expect(404);
    const given = await put(`/me/children/${child.id}/consents/public-media`, parent.cookie, {
      granted: true,
    }).expect(200);
    expect(given.body).toMatchObject({ granted: true });
    expect((await get(search, asEditor).expect(200)).body.items).toEqual([
      expect.objectContaining({ id: child.id }),
    ]);
    expect((await media([child.id])).status).toBe(201);
    expect((await media([child.id, other.id])).status).toBe(400);
    await get(`/cms/consented-students?q=x`, asNorth).expect(403);
  });

  it('lets an author of one branch find and tag only that branch’s children', async () => {
    const asSouthEditor = await signInAs(
      h,
      await createUser(h, { grants: [{ role: 'EDITOR', branchId: south.id }] }),
    );
    const northChild = await newStudent(north.id);
    const southChild = await newStudent(south.id);
    for (const child of [northChild, southChild]) {
      const parent = await parentOf(child.id);
      await put(`/me/children/${child.id}/consents/public-media`, parent.cookie, {
        granted: true,
      }).expect(200);
    }
    const find = async (name: string, cookie: string) =>
      (
        (await get(`/cms/consented-students?q=${encodeURIComponent(name)}`, cookie).expect(200))
          .body.items as { id: string }[]
      ).map((i) => i.id);
    expect(await find(northChild.name, asSouthEditor)).toEqual([]);
    expect(await find(southChild.name, asSouthEditor)).toEqual([southChild.id]);
    // An organisation-wide editor still finds both.
    expect(await find(northChild.name, asEditor)).toEqual([northChild.id]);
    const upload = (studentIds: string[]) =>
      post('/cms/media', asSouthEditor, {
        fileName: 'lop.jpg',
        mimeType: 'image/jpeg',
        size: 1000,
        alt: 'Giờ học',
        studentIds,
      });
    await upload([northChild.id]).expect(404);
    await upload([southChild.id]).expect(201);
  });

  it('is recorded by staff only with a reference, within their branch', async () => {
    const child = await newStudent();
    const path = `/students/${child.id}/consents/public-media`;
    await put(path, asNorth, { granted: true }).expect(400);
    await put(path, asSouth, { granted: true, note: 'Phiếu 12' }).expect(404);
    const saved = await put(path, asNorth, { granted: true, note: 'Phiếu 12' }).expect(200);
    expect(saved.body.history[0]).toMatchObject({ source: 'STAFF_RECORD', note: 'Phiếu 12' });
    await get(`/students/${child.id}/consents`, asSouth).expect(404);
  });

  it('takes the photos off the public site as soon as it is withdrawn', async () => {
    const child = await newStudent();
    const parent = await parentOf(child.id);
    const path = `/me/children/${child.id}/consents/public-media`;
    await put(path, parent.cookie, { granted: true }).expect(200);
    const asset = await h.prisma.mediaAsset.create({
      data: {
        key: `media/${randomUUID()}`,
        fileName: 'a.jpg',
        mimeType: 'image/jpeg',
        size: 1,
        alt: 'Ảnh lớp',
        ready: true,
        studentIds: [child.id],
        uploadedBy: randomUUID(),
      },
    });
    const block = await h.prisma.siteBlock.create({
      data: {
        kind: 'GALLERY',
        title: `Q07 ${randomUUID()}`,
        mediaId: asset.id,
        published: true,
        createdBy: randomUUID(),
      },
    });
    const shown = async () =>
      ((await get('/public/blocks?kind=GALLERY', '').expect(200)).body.items as { id: string }[])
        .map((b) => b.id)
        .includes(block.id);
    expect(await shown()).toBe(true);

    await put(path, parent.cookie, { granted: false }).expect(200);
    expect(await shown()).toBe(false);
    await get(`/public/media/${asset.id}`, '').expect(404);
    const event = await h.prisma.auditEvent.findFirst({
      where: { objectId: child.id, action: 'consent.withdrawn' },
    });
    expect(event?.data).toMatchObject({ withdrawnMedia: 1, source: 'PARENT_PORTAL' });
  });
});

describe('job application retention (B18, D-065)', () => {
  it('deletes applications older than the period and keeps newer ones', async () => {
    const { purgeOldApplications } = await import('@futuretech/backend-core');
    const make = (daysAgo: number) =>
      h.prisma.jobApplication.create({
        data: {
          name: 'Ứng viên giả lập',
          email: `${randomUUID()}@example.test`,
          position: 'Giáo viên',
          message: 'x',
          createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60_000),
        },
      });
    const [old, fresh] = [await make(400), await make(10)];
    expect(await purgeOldApplications(h.prisma, 0)).toBe(0);
    expect(await purgeOldApplications(h.prisma, 365)).toBeGreaterThanOrEqual(1);
    await expect(h.prisma.jobApplication.findUnique({ where: { id: old.id } })).resolves.toBeNull();
    await expect(
      h.prisma.jobApplication.findUnique({ where: { id: fresh.id } }),
    ).resolves.not.toBeNull();
  });
});
