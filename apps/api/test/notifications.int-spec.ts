import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asAcademic: string;
let asSouthAcademic: string;
let courseId: string;
let teacher: { id: string; cookie: string };
let otherTeacher: { id: string; cookie: string };
let classId: string;
let kidA: Kid;
let kidB: Kid;
let parentA: string;
let parentB: string;
let parentAUserId: string;

interface Kid {
  id: string;
  cookie: string;
  enrollmentId: string;
}

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);

async function newTeacher(branchId = north.id) {
  const user = await createUser(h, { grants: [{ role: 'TEACHER', branchId }] });
  return { id: user.id, cookie: await signIn(h, user.email) };
}

async function newClass(forTeacher = teacher.id) {
  const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
    201,
  );
  const first = new Date(Date.now() + 500 * DAY + 7 * 3_600_000);
  const res = await post('/classes', asAdmin, {
    branchId: north.id,
    courseId,
    code: `A-${tag()}`.toUpperCase(),
    name: 'Lớp đánh giá',
    capacity: 10,
    teacherId: forTeacher,
    assistantIds: [],
    startDate: first.toISOString().slice(0, 10),
    sessions: 2,
    rules: [
      { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
    ],
  }).expect(201);
  return res.body.id as string;
}

async function newKid(inClass: string): Promise<Kid> {
  const student = (
    await post('/students', asAdmin, {
      name: `Học viên ${tag()}`,
      birthDate: '2016-05-20',
      branchId: north.id,
    }).expect(201)
  ).body;
  const user = await createUser(h, { grants: [{ role: 'STUDENT' }] });
  await h.prisma.student.update({ where: { id: student.id }, data: { userId: user.id } });
  const enrollment = (
    await post(`/classes/${inClass}/enrollments`, asAdmin, { studentId: student.id }).expect(201)
  ).body;
  return {
    id: student.id,
    cookie: await signIn(h, user.email),
    enrollmentId: (enrollment.id ?? enrollment.enrollmentId) as string,
  };
}

async function newParent(studentId: string): Promise<string> {
  const user = await createUser(h, { grants: [{ role: 'PARENT' }] });
  const guardian = await h.prisma.guardian.create({
    data: {
      name: 'Phụ huynh',
      phone: `+849${Date.now()}${Math.floor(Math.random() * 90 + 10)}`,
      userId: user.id,
    },
  });
  await h.prisma.guardianLink.create({
    data: { guardianId: guardian.id, studentId, relationship: 'MOTHER', verifiedAt: new Date() },
  });
  lastParentUser = user.id;
  return signIn(h, user.email);
}
let lastParentUser = '';

const unread = async (cookie: string) => (await get('/me/notifications', cookie).expect(200)).body;
const count = (userId: string) => h.prisma.notification.count({ where: { userId } });

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `N-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  const admin = await createUser(h, { grants: [{ role: 'ADMIN' }] });
  asAdmin = await signInAs(h, admin);
  const academic = async (branchId: string) =>
    signIn(h, (await createUser(h, { grants: [{ role: 'ACADEMIC', branchId }] })).email);
  asAcademic = await academic(north.id);
  asSouthAcademic = await academic(south.id);
  teacher = await newTeacher();
  otherTeacher = await newTeacher();
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'R',
  });
  const course = await post('/courses', asAdmin, {
    programId: program.body.id,
    code: `C-${tag()}`,
    name: 'Cấp 1',
    level: 1,
    ageMin: 6,
    ageMax: 12,
  }).expect(201);
  courseId = course.body.id;
  await put(`/courses/${courseId}/teachers`, asAdmin, { userIds: [teacher.id] });
  classId = await newClass();
  [kidA, kidB] = await Promise.all([newKid(classId), newKid(classId)]);
  parentA = await newParent(kidA.id);
  parentAUserId = lastParentUser;
  parentB = await newParent(kidB.id);
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

async function startedSession(): Promise<string> {
  const session = await h.prisma.classSession.findFirstOrThrow({
    where: { classId, status: 'PLANNED' },
    orderBy: { number: 'asc' },
  });
  await h.prisma.classSession.update({ where: { id: session.id }, data: { status: 'TEACHING' } });
  return session.id;
}

describe('grades and certificates notify the family once', () => {
  it('reaches the student and verified parents of that child only, and never twice', async () => {
    const draft = await post(`/classes/${classId}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: 'Dự án',
    }).expect(201);
    const id = draft.body.id as string;
    await post(`/assignments/${id}/publish`, teacher.cookie).expect(200);
    await post(`/me/student/assignments/${id}/submit`, kidA.cookie, { text: 'xong' }).expect(200);
    const [row] = (await get(`/assignments/${id}/submissions`, teacher.cookie)).body.items;
    const scores = {
      'Hoàn thành yêu cầu': 4,
      'Sáng tạo': 2,
      'Trình bày, giải thích': 2,
      'Tư duy logic': 2,
    };
    await put(`/submissions/${row.id}/grade`, teacher.cookie, {
      manualScores: scores,
      version: row.version,
    }).expect(200);
    expect((await unread(kidA.cookie)).items).toHaveLength(0);

    await post(`/assignments/${id}/grades/publish`, teacher.cookie).expect(200);
    await post(`/assignments/${id}/grades/publish`, teacher.cookie).expect(200);
    const mine = await unread(kidA.cookie);
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ kind: 'GRADES_PUBLISHED', read: false });
    expect((await unread(parentA)).items).toHaveLength(1);
    expect((await unread(parentB)).items).toHaveLength(0);
    expect((await unread(kidB.cookie)).items).toHaveLength(0);
  });

  it('skips a parent whose link is unverified or revoked', async () => {
    const kid = await newKid(classId);
    const cookie = await newParent(kid.id);
    await h.prisma.guardianLink.updateMany({
      where: { studentId: kid.id },
      data: { revokedAt: new Date() },
    });
    const draft = await post(`/classes/${classId}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: 'D2',
    }).expect(201);
    await post(`/assignments/${draft.body.id}/publish`, teacher.cookie).expect(200);
    await post(`/me/student/assignments/${draft.body.id}/submit`, kid.cookie, { text: 'x' }).expect(
      200,
    );
    const [row] = (await get(`/assignments/${draft.body.id}/submissions`, teacher.cookie)).body
      .items;
    await put(`/submissions/${row.id}/grade`, teacher.cookie, {
      manualScores: {
        'Hoàn thành yêu cầu': 1,
        'Sáng tạo': 1,
        'Trình bày, giải thích': 1,
        'Tư duy logic': 1,
      },
      version: row.version,
    }).expect(200);
    await post(`/assignments/${draft.body.id}/grades/publish`, teacher.cookie).expect(200);
    expect((await unread(kid.cookie)).items).toHaveLength(1);
    // The revoked parent lost both the notice and the child.
    expect((await unread(cookie)).items).toHaveLength(0);
    await get(`/me/children/${kid.id}/progress`, cookie).expect(404);
  });
});

describe('session reports', () => {
  it('are for started sessions, enrolled students and the class staff only', async () => {
    const planned = await h.prisma.classSession.findFirstOrThrow({
      where: { classId, status: 'PLANNED' },
    });
    const early = await post(`/sessions/${planned.id}/report`, teacher.cookie, { summary: 'x' });
    expect(early.body.code).toBe('NOT_STARTED');
    const sessionId = await startedSession();
    await post(`/sessions/${sessionId}/report`, otherTeacher.cookie, { summary: 'x' }).expect(404);
    await post(`/sessions/${sessionId}/report`, asSouthAcademic, { summary: 'x' }).expect(404);
    const stranger = await post(`/sessions/${sessionId}/report`, teacher.cookie, {
      summary: 'x',
      comments: [{ studentId: randomUUID(), comment: 'a' }],
    });
    expect(stranger.body.code).toBe('NOT_ENROLLED');
    await post(`/sessions/${sessionId}/report`, kidA.cookie, { summary: 'x' }).expect(403);
  });

  it('reach each family with its own comment, and a repeat sends nothing new', async () => {
    const sessionId = await startedSession();
    const before = await count(parentAUserId);
    const body = {
      summary: 'Hôm nay lắp xe',
      comments: [{ studentId: kidA.id, comment: 'Em A rất tập trung' }],
    };
    const first = await post(`/sessions/${sessionId}/report`, teacher.cookie, body).expect(200);
    expect(first.body.students).toBeGreaterThanOrEqual(2);
    const again = await post(`/sessions/${sessionId}/report`, asAcademic, {
      ...body,
      summary: 'Bản sửa',
    }).expect(200);
    expect(again.body.notified).toBe(0);
    expect(await count(parentAUserId)).toBe(before + 1);

    const a = (await get(`/me/children/${kidA.id}/progress`, parentA).expect(200)).body;
    expect(a.reports[0]).toMatchObject({ summary: 'Bản sửa', comment: 'Em A rất tập trung' });
    await get(`/me/children/${kidA.id}/progress`, parentB).expect(404);
    const b = (await get(`/me/children/${kidB.id}/progress`, parentB).expect(200)).body;
    expect(b.reports[0].comment).toBeNull();
    expect(JSON.stringify(a)).not.toContain('Em B');
    const own = (await get('/me/student/progress', kidA.cookie).expect(200)).body;
    expect(own.reports).toHaveLength(1);
    expect(
      (await get(`/sessions/${sessionId}/reports`, teacher.cookie)).body.items.length,
    ).toBeGreaterThanOrEqual(2);
    await get(`/sessions/${sessionId}/reports`, otherTeacher.cookie).expect(404);
  });
});

describe('progress', () => {
  it('counts attendance and hides the teacher note', async () => {
    const session = await h.prisma.classSession.findFirstOrThrow({
      where: { classId },
      orderBy: { number: 'asc' },
    });
    await h.prisma.attendance.create({
      data: {
        sessionId: session.id,
        studentId: kidB.id,
        enrollmentId: kidB.enrollmentId,
        status: 'LATE',
        recordedBy: teacher.id,
      },
    });
    await h.prisma.learningLog.create({
      data: {
        sessionId: session.id,
        authorId: teacher.id,
        doneSlides: [],
        totalSlides: 0,
        note: 'GHI-CHÚ-RIÊNG',
      },
    });
    const res = (await get(`/me/children/${kidB.id}/progress`, parentB).expect(200)).body;
    expect(res.attendance).toMatchObject({ total: 1, present: 1 });
    expect(JSON.stringify(res)).not.toContain('GHI-CHÚ-RIÊNG');
  });
});

describe('class announcements and the inbox', () => {
  it('go to one class, are counted, and only the class staff may send', async () => {
    const sent = await post(`/classes/${classId}/announcements`, teacher.cookie, {
      title: 'Nghỉ lễ',
      body: 'Tuần sau nghỉ',
    }).expect(201);
    expect(sent.body.recipients).toBeGreaterThanOrEqual(4);
    await post(`/classes/${classId}/announcements`, otherTeacher.cookie, {
      title: 'x',
      body: 'y',
    }).expect(404);
    await post(`/classes/${classId}/announcements`, asSouthAcademic, {
      title: 'x',
      body: 'y',
    }).expect(404);
    await post(`/classes/${classId}/announcements`, parentA, { title: 'x', body: 'y' }).expect(403);
    await post(`/classes/${classId}/announcements`, teacher.cookie, {
      title: '',
      body: 'y',
    }).expect(400);
    expect(
      (await get(`/classes/${classId}/announcements`, asAcademic).expect(200)).body.items[0].title,
    ).toBe('Nghỉ lễ');
    const outsider = await newKid(await newClass(otherTeacher.id));
    expect(
      (await unread(outsider.cookie)).items.some((n: { title: string }) =>
        n.title.includes('Nghỉ lễ'),
      ),
    ).toBe(false);
  });

  it('marks only the own notices as read', async () => {
    const mine = await unread(parentA);
    expect(mine.unread).toBeGreaterThan(0);
    const theirs = (await unread(parentB)).items[0].id as string;
    await post('/me/notifications/read', parentA, { ids: [theirs] }).expect(200);
    expect((await unread(parentB)).items.find((n: { id: string }) => n.id === theirs).read).toBe(
      false,
    );
    await post('/me/notifications/read', parentA, { ids: 'all' }).expect(200);
    expect((await unread(parentA)).unread).toBe(0);
    // Staff have an inbox too, but it never holds another account's notices.
    const staff = await unread(teacher.cookie);
    expect(staff.items.map((n: { id: string }) => n.id)).not.toContain(theirs);
    await post('/me/notifications/read', teacher.cookie, { ids: [theirs] }).expect(200);
    expect((await unread(parentB)).items.find((n: { id: string }) => n.id === theirs).read).toBe(
      false,
    );
  });
});
