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

async function newClass(forTeacher = teacher.id, offsetDays = 500) {
  const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
    201,
  );
  const first = new Date(Date.now() + offsetDays * DAY + 7 * 3_600_000);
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
  return signIn(h, user.email);
}

const question = (body: object, cookie = teacher.cookie) =>
  post(`/courses/${courseId}/questions`, cookie, body);
const closed = {
  single: { kind: 'SINGLE', prompt: '2+2?', options: ['3', '4'], answer: 1, points: 2 },
  bool: { kind: 'TRUE_FALSE', prompt: 'Trời xanh', options: [], answer: true, points: 1 },
  blank: {
    kind: 'FILL_BLANK',
    prompt: 'Thủ đô?',
    options: [],
    answer: ['Hà Nội', 'ha noi'],
    points: 2,
  },
  essay: { kind: 'ESSAY', prompt: 'Kể về robot', options: [], answer: null, points: 5 },
};

async function bankIds(kinds: (keyof typeof closed)[]) {
  const ids: Record<string, string> = {};
  for (const kind of kinds) ids[kind] = (await question(closed[kind]).expect(201)).body.id;
  return ids;
}

async function quiz(ids: string[], extra: object = {}, cookie = teacher.cookie, inClass = classId) {
  const draft = await post(`/classes/${inClass}/assignments`, cookie, {
    kind: 'QUIZ',
    title: `Kiểm tra ${tag()}`,
    questionIds: ids,
    maxAttempts: 1,
    ...extra,
  }).expect(201);
  await post(`/assignments/${draft.body.id}/publish`, cookie).expect(200);
  return draft.body.id as string;
}

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `S-${tag()}`.toUpperCase(), name } });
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
  await post(`/courses/${courseId}/teachers`, asAdmin, { userIds: [teacher.id] }).catch(
    () => undefined,
  );
  await put(`/courses/${courseId}/teachers`, asAdmin, { userIds: [teacher.id] });
  classId = await newClass();
  [kidA, kidB] = await Promise.all([newKid(classId), newKid(classId)]);
  [parentA, parentB] = await Promise.all([newParent(kidA.id), newParent(kidB.id)]);
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('question bank', () => {
  it('is written by an author of the course and checks the answer key', async () => {
    await question(closed.single).expect(201);
    const bad = await question({ ...closed.single, answer: 5 });
    expect([bad.status, bad.body.code]).toEqual([400, 'INVALID_QUESTION']);
    await question({ ...closed.blank, answer: [' '] }).expect(400);
    await question({ ...closed.essay, answer: true }).expect(400);
    await question(closed.single, otherTeacher.cookie).expect(404);
    await get(`/courses/${courseId}/questions`, kidA.cookie).expect(403);
  });

  it('rejects a stale edit and keeps the kind fixed', async () => {
    const q = (await question(closed.bool).expect(201)).body;
    await put(`/questions/${q.id}`, teacher.cookie, {
      ...closed.bool,
      active: true,
      version: 1,
    }).expect(200);
    const stale = await put(`/questions/${q.id}`, teacher.cookie, {
      ...closed.bool,
      active: true,
      version: 1,
    });
    expect(stale.body.code).toBe('STALE_VERSION');
    const kind = await put(`/questions/${q.id}`, teacher.cookie, {
      ...closed.single,
      active: true,
      version: 2,
    });
    expect(kind.body.code).toBe('KIND_FIXED');
  });
});

describe('a quiz', () => {
  it('is copied at publish, hides the key, marks by itself and releases grades only when published', async () => {
    const ids = await bankIds(['single', 'bool', 'blank', 'essay']);
    const id = await quiz(Object.values(ids), { shuffle: true, timeLimitMin: 20 });
    // The bank changes afterwards; the assignment keeps its copy.
    const bank = (await get(`/courses/${courseId}/questions`, teacher.cookie)).body.items as {
      id: string;
      version: number;
    }[];
    const single = bank.find((x) => x.id === ids.single)!;
    await put(`/questions/${ids.single}`, teacher.cookie, {
      ...closed.single,
      answer: 0,
      active: true,
      version: single.version,
    }).expect(200);
    const detail = (await get(`/assignments/${id}`, teacher.cookie).expect(200)).body;
    expect(detail.maxScore).toBe(10);
    expect(detail.questions.find((x: { id: string }) => x.id === ids.single).answer).toBe(1);

    // The student sees no question before starting, and never the key.
    const before = (await get(`/me/student/assignments/${id}`, kidA.cookie).expect(200)).body;
    expect(before.questions).toEqual([]);
    const started = (await post(`/me/student/assignments/${id}/start`, kidA.cookie).expect(200))
      .body;
    expect(started.questions).toHaveLength(4);
    expect(JSON.stringify(started)).not.toContain('"answer"');
    const again = (await post(`/me/student/assignments/${id}/start`, kidA.cookie).expect(200)).body;
    expect(again.attempts).toHaveLength(1);
    expect(again.attempts[0].startedAt).toBe(started.attempts[0].startedAt);

    const done = await post(`/me/student/assignments/${id}/submit`, kidA.cookie, {
      answers: {
        [ids.single!]: 1,
        [ids.bool!]: true,
        [ids.blank!]: ' HÀ  nội ',
        [ids.essay!]: 'Robot rất vui',
      },
    }).expect(200);
    expect(done.body.attempts[0]).toMatchObject({
      status: 'SUBMITTED',
      graded: false,
      score: null,
    });

    const subs = (await get(`/assignments/${id}/submissions`, teacher.cookie).expect(200)).body
      .items;
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ autoScore: 5, status: 'SUBMITTED' });

    // Essay points are limited to the question's own points.
    const over = await put(`/submissions/${subs[0].id}/grade`, teacher.cookie, {
      manualScores: { [ids.essay!]: 6 },
      version: subs[0].version,
    });
    expect(over.body.code).toBe('INVALID_SCORES');
    const graded = await put(`/submissions/${subs[0].id}/grade`, teacher.cookie, {
      manualScores: { [ids.essay!]: 4 },
      comment: 'Làm tốt',
      version: subs[0].version,
    }).expect(200);
    expect(graded.body).toMatchObject({ score: 9, status: 'GRADED', published: false });

    // Private until released.
    const hidden = (await get(`/me/student/assignments/${id}`, kidA.cookie)).body.attempts[0];
    expect([hidden.score, hidden.comment, hidden.graded]).toEqual([null, null, false]);
    expect((await get('/me/student/grades', kidA.cookie).expect(200)).body.items).toHaveLength(0);

    const released = await post(`/assignments/${id}/grades/publish`, teacher.cookie).expect(200);
    expect(released.body.published).toBe(1);
    const shown = (await get(`/me/student/assignments/${id}`, kidA.cookie)).body.attempts[0];
    expect([shown.score, shown.comment]).toEqual([9, 'Làm tốt']);
    const grades = (await get(`/me/children/${kidA.id}/grades`, parentA).expect(200)).body.items;
    expect(grades[0]).toMatchObject({ score: 9, maxScore: 10 });
    await get(`/me/children/${kidA.id}/grades`, parentB).expect(404);
    const audit = await h.prisma.auditEvent.findFirst({
      where: { action: 'grades.published', objectId: id },
    });
    expect(audit).not.toBeNull();
  });

  it('marks a quiz without essays at once, and limits attempts under concurrency', async () => {
    const ids = await bankIds(['single', 'bool']);
    const id = await quiz(Object.values(ids), { maxAttempts: 2 });
    const starts = await Promise.all(
      [1, 2, 3].map(() => post(`/me/student/assignments/${id}/start`, kidB.cookie)),
    );
    expect(starts.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await h.prisma.submission.count({ where: { assignmentId: id } })).toBe(1);
    await post(`/me/student/assignments/${id}/submit`, kidB.cookie, {
      answers: { [ids.single!]: 1, [ids.bool!]: false },
    }).expect(200);
    const sub = await h.prisma.submission.findFirstOrThrow({ where: { assignmentId: id } });
    expect([sub.status, sub.score]).toEqual(['GRADED', 2]);
    await post(`/me/student/assignments/${id}/start`, kidB.cookie).expect(200);
    await post(`/me/student/assignments/${id}/submit`, kidB.cookie, { answers: {} }).expect(200);
    const third = await post(`/me/student/assignments/${id}/start`, kidB.cookie);
    expect(third.body.code).toBe('ATTEMPTS_EXHAUSTED');
    const bogus = await post(`/me/student/assignments/${id}/submit`, kidB.cookie, { answers: {} });
    expect(bogus.body.code).toBe('NOT_STARTED');
  });

  it('flags a late finish instead of dropping it', async () => {
    const ids = await bankIds(['single']);
    const id = await quiz(Object.values(ids), { timeLimitMin: 1 });
    await post(`/me/student/assignments/${id}/start`, kidA.cookie).expect(200);
    await h.prisma.submission.updateMany({
      where: { assignmentId: id },
      data: { startedAt: new Date(Date.now() - 5 * 60_000) },
    });
    await post(`/me/student/assignments/${id}/submit`, kidA.cookie, {
      answers: { [ids.single!]: 1 },
    }).expect(200);
    const row = await h.prisma.submission.findFirstOrThrow({ where: { assignmentId: id } });
    expect([row.late, row.autoScore]).toEqual([true, 2]);
  });

  it('refuses a question of another course and an edit after publishing', async () => {
    const otherCourse = await post('/courses', asAdmin, {
      programId: (await h.prisma.course.findUniqueOrThrow({ where: { id: courseId } })).programId,
      code: `C-${tag()}`,
      name: 'Cấp 2',
      level: 2,
      ageMin: 6,
      ageMax: 12,
    }).expect(201);
    const foreign = await post(
      `/courses/${otherCourse.body.id}/questions`,
      asAdmin,
      closed.single,
    ).expect(201);
    const bad = await post(`/classes/${classId}/assignments`, teacher.cookie, {
      kind: 'QUIZ',
      title: 'x',
      questionIds: [foreign.body.id],
    });
    expect(bad.body.code).toBe('INVALID_QUESTIONS');
    const ids = await bankIds(['single']);
    const id = await quiz(Object.values(ids));
    const edit = await put(`/assignments/${id}`, teacher.cookie, {
      kind: 'QUIZ',
      title: 'đổi',
      questionIds: Object.values(ids),
      version: 1,
    });
    expect(edit.status).toBe(409);
    await post(`/assignments/${id}/publish`, teacher.cookie).expect(409);
  });
});

describe('a project', () => {
  it('takes text or an https link, is graded on the sample rubric and resubmitted within limits', async () => {
    const draft = await post(`/classes/${classId}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: 'Robot đầu tay',
      maxAttempts: 2,
      dueAt: new Date(Date.now() - 1000).toISOString(),
    }).expect(201);
    const id = draft.body.id as string;
    await post(`/me/student/assignments/${id}/submit`, kidA.cookie, { text: 'x' }).expect(404);
    const published = (await post(`/assignments/${id}/publish`, teacher.cookie).expect(200)).body;
    expect(published.rubric).toHaveLength(4);
    expect(published.maxScore).toBe(10);

    const submit = (body: object) =>
      post(`/me/student/assignments/${id}/submit`, kidA.cookie, body);
    expect((await submit({})).body.code).toBe('EMPTY_SUBMISSION');
    expect((await submit({ link: 'http://example.com/x' })).body.code).toBe('INVALID_LINK');
    expect((await submit({ link: 'https://user:pw@example.com/x' })).body.code).toBe(
      'INVALID_LINK',
    );
    expect((await submit({ link: 'javascript:alert(1)' })).body.code).toBe('INVALID_LINK');
    await submit({ link: 'https://example.com/robot', text: 'Em đã làm xong' }).expect(200);

    const [row] = (await get(`/assignments/${id}/submissions`, teacher.cookie)).body.items;
    expect(row).toMatchObject({
      late: true,
      link: 'https://example.com/robot',
      status: 'SUBMITTED',
    });
    const scores = {
      'Hoàn thành yêu cầu': 4,
      'Sáng tạo': 1,
      'Trình bày, giải thích': 2,
      'Tư duy logic': 2,
    };
    const tooMuch = await put(`/submissions/${row.id}/grade`, teacher.cookie, {
      manualScores: { ...scores, 'Sáng tạo': 3 },
      version: row.version,
    });
    expect(tooMuch.body.code).toBe('INVALID_SCORES');
    const partial = await put(`/submissions/${row.id}/grade`, teacher.cookie, {
      manualScores: { 'Sáng tạo': 1 },
      version: row.version,
    });
    expect(partial.body.code).toBe('INVALID_SCORES');
    const graded = await put(`/submissions/${row.id}/grade`, teacher.cookie, {
      manualScores: scores,
      version: row.version,
    }).expect(200);
    expect(graded.body.score).toBe(9);

    await submit({ text: 'Làm lại' }).expect(200);
    expect((await submit({ text: 'Lần ba' })).body.code).toBe('ATTEMPTS_EXHAUSTED');
    await post(`/assignments/${id}/close`, teacher.cookie).expect(200);
    await post(`/assignments/${id}/close`, teacher.cookie).expect(409);
  });
});

describe('who can reach what', () => {
  it('keeps other classes, branches and roles out', async () => {
    const ids = await bankIds(['single']);
    const id = await quiz(Object.values(ids));
    await get(`/assignments/${id}`, otherTeacher.cookie).expect(404);
    await get(`/assignments/${id}`, asSouthAcademic).expect(404);
    await get(`/assignments/${id}/submissions`, otherTeacher.cookie).expect(404);
    await get(`/assignments/${id}`, asAcademic).expect(200);
    await get(`/assignments/${id}`, kidA.cookie).expect(403);
    await get(`/classes/${classId}/gradebook`, otherTeacher.cookie).expect(404);
    await post(`/classes/${classId}/assignments`, otherTeacher.cookie, {
      kind: 'PROJECT',
      title: 'x',
    }).expect(404);

    // A student outside the class cannot open or start it.
    const strangerClass = await newClass(otherTeacher.id);
    const stranger = await newKid(strangerClass);
    await get(`/me/student/assignments/${id}`, stranger.cookie).expect(404);
    await post(`/me/student/assignments/${id}/start`, stranger.cookie).expect(404);
    expect((await get('/me/student/assignments', stranger.cookie)).body.items).toEqual([]);
    // Staff and parents have no student portal.
    await get('/me/student/assignments', teacher.cookie).expect(403);
    await get('/me/student/assignments', parentA).expect(403);
  });

  it('lets only the class teacher give a sign-in code, and only to a pupil of that class', async () => {
    const path = `/classes/${classId}/students/${kidA.id}/sign-in-code`;
    const issued = (await post(path, teacher.cookie).expect(200)).body;
    expect(issued.code).toBeTruthy();
    expect(issued.qrDataUrl).toMatch(/^data:image\/png/);
    await post(path, otherTeacher.cookie).expect(404);
    await post(path, asSouthAcademic).expect(404);
    await post(path, parentA).expect(403);
    const outsider = await newKid(await newClass((await newTeacher()).id));
    await post(`/classes/${classId}/students/${outsider.id}/sign-in-code`, teacher.cookie).expect(
      404,
    );
    // The teacher still has no right over the student record itself.
    await post(`/students/${kidA.id}/sign-in-code`, teacher.cookie).expect(403);
  });

  it('scores work by session, and refuses a session of another class', async () => {
    const sessionOf = async (id: string) =>
      (await h.prisma.classSession.findFirstOrThrow({ where: { classId: id, number: 1 } })).id;
    const elsewhere = await sessionOf(await newClass((await newTeacher()).id));
    const body = { kind: 'PROJECT', title: 'Theo buổi' };
    await post(`/classes/${classId}/assignments`, teacher.cookie, {
      ...body,
      sessionId: elsewhere,
    }).expect(400);
    const sessionId = await sessionOf(classId);
    const made = await post(`/classes/${classId}/assignments`, teacher.cookie, {
      ...body,
      sessionId,
    }).expect(201);
    expect(made.body.sessionId).toBe(sessionId);
  });

  it('does not let a dropped enrollment hand in work', async () => {
    const ids = await bankIds(['single']);
    const id = await quiz(Object.values(ids));
    await post(`/me/student/assignments/${id}/start`, kidB.cookie).expect(200);
    await h.prisma.enrollment.update({
      where: { id: kidB.enrollmentId },
      data: { status: 'DROPPED' },
    });
    await post(`/me/student/assignments/${id}/submit`, kidB.cookie, { answers: {} }).expect(404);
    await h.prisma.enrollment.update({
      where: { id: kidB.enrollmentId },
      data: { status: 'ACTIVE' },
    });
  });
});

describe('gradebook and certificates', () => {
  it('shows the best published grade and issues a certificate only when the rule is met', async () => {
    const id = classId;
    const sessions = await h.prisma.classSession.findMany({ where: { classId: id } });
    const book = (await get(`/classes/${id}/gradebook`, teacher.cookie).expect(200)).body;
    expect(book.rows.map((r: { studentId: string }) => r.studentId).sort()).toEqual(
      [kidA.id, kidB.id].sort(),
    );
    const rowA = book.rows.find((r: { studentId: string }) => r.studentId === kidA.id);
    expect(rowA.averagePercent).not.toBeNull();

    const before = (await get(`/classes/${id}/certificates`, asAcademic).expect(200)).body;
    expect(
      before.items.find((i: { studentName: string }) => i.studentName).problems.length,
    ).toBeGreaterThan(0);
    const refused = await post(`/enrollments/${kidA.enrollmentId}/certificate`, asAcademic, {});
    expect([refused.status, refused.body.code]).toEqual([400, 'NOT_ELIGIBLE']);
    await get(`/classes/${id}/certificates`, teacher.cookie).expect(403);
    await post(`/enrollments/${kidA.enrollmentId}/certificate`, asSouthAcademic, {}).expect(404);

    // Both sessions held and attended; every assignment closed; grades published.
    for (const s of sessions) {
      await h.prisma.classSession.update({ where: { id: s.id }, data: { status: 'COMPLETED' } });
      await h.prisma.attendance.create({
        data: {
          sessionId: s.id,
          studentId: kidA.id,
          enrollmentId: kidA.enrollmentId,
          status: 'PRESENT',
          recordedBy: teacher.id,
        },
      });
    }
    const open = await h.prisma.assignment.findMany({
      where: { classId: id, status: 'PUBLISHED' },
    });
    for (const a of open) {
      await post(`/assignments/${a.id}/grades/publish`, teacher.cookie).expect(200);
      await post(`/assignments/${a.id}/close`, teacher.cookie).expect(200);
    }
    // Strict: a student with no work on a closed assignment averages 0 and is not eligible.
    const issued = await post(`/enrollments/${kidA.enrollmentId}/certificate`, asAcademic, {
      minAverage: 0,
    }).expect(201);
    expect(issued.body.code).toMatch(/^FT-[0-9A-F]{12}$/);
    // LMS-33/34: anyone can check the code; the name is shortened.
    const checked = (
      await call(h, 'get', `/public/certificates/${issued.body.code.toLowerCase()}`).expect(200)
    ).body;
    expect(checked).toMatchObject({ code: issued.body.code, valid: true, courseName: 'Cấp 1' });
    const fullName = (await h.prisma.student.findUniqueOrThrow({ where: { id: kidA.id } })).name;
    expect(checked.studentName).not.toBe(fullName);
    expect(checked.studentName).toBe(`H. v. ${fullName.split(' ').pop()}`);
    await call(h, 'get', '/public/certificates/FT-000000000000').expect(404);
    expect(
      (await post(`/enrollments/${kidA.enrollmentId}/certificate`, asAcademic, { minAverage: 0 }))
        .body.code,
    ).toBe('ALREADY_ISSUED');
    expect(
      (await get('/me/student/certificates', kidA.cookie).expect(200)).body.items,
    ).toHaveLength(1);
    expect(
      (await get(`/me/children/${kidA.id}/certificates`, parentA).expect(200)).body.items,
    ).toHaveLength(1);
    await get(`/me/children/${kidA.id}/certificates`, parentB).expect(404);

    // Kid B never attended: no certificate.
    expect(
      (await post(`/enrollments/${kidB.enrollmentId}/certificate`, asAcademic, { minAverage: 0 }))
        .body.code,
    ).toBe('NOT_ELIGIBLE');

    await post(`/certificates/${issued.body.id}/revoke`, asAcademic, {}).expect(400);
    await post(`/certificates/${issued.body.id}/revoke`, asSouthAcademic, { reason: 'x' }).expect(
      404,
    );
    await post(`/certificates/${issued.body.id}/revoke`, asAcademic, { reason: 'Cấp nhầm' }).expect(
      200,
    );
    expect((await get('/me/student/certificates', kidA.cookie)).body.items).toEqual([]);
    expect(
      (await call(h, 'get', `/public/certificates/${issued.body.code}`).expect(200)).body,
    ).toMatchObject({ valid: false });
    expect(
      (await post(`/certificates/${issued.body.id}/revoke`, asAcademic, { reason: 'lần hai' }))
        .status,
    ).toBe(409);
  });
});

describe('P1 verification: question kinds, project files, certificate template', () => {
  it('marks an ordering question by itself and leaves code to the teacher (LMS-26)', async () => {
    const inClass = await newClass(teacher.id, 620);
    const kid = await newKid(inClass);
    const steps = ['Nối pin', 'Bật công tắc', 'Chạy chương trình'];
    await question({
      kind: 'ORDERING',
      prompt: 'Sắp xếp',
      options: steps,
      answer: [0, 1, 2],
      points: 3,
    }).expect(400);
    await question({
      kind: 'ORDERING',
      prompt: 'Sắp xếp',
      options: ['a', 'a'],
      answer: null,
      points: 3,
    }).expect(400);
    const order = (
      await question({
        kind: 'ORDERING',
        prompt: 'Sắp xếp các bước',
        options: steps,
        answer: null,
        points: 3,
      }).expect(201)
    ).body.id as string;
    const code = (
      await question({
        kind: 'CODE',
        prompt: 'Viết hàm cộng hai số',
        options: [],
        answer: null,
        points: 4,
      }).expect(201)
    ).body.id as string;
    const id = await quiz([order, code], {}, teacher.cookie, inClass);
    const started = (await post(`/me/student/assignments/${id}/start`, kid.cookie).expect(200))
      .body;
    // The order is never given away: only the steps.
    expect(JSON.stringify(started)).not.toContain('"answer"');
    await post(`/me/student/assignments/${id}/submit`, kid.cookie, {
      answers: { [order]: steps, [code]: 'def cong(a, b):\n    return a + b' },
    }).expect(200);
    const [sub] = (await get(`/assignments/${id}/submissions`, teacher.cookie).expect(200)).body
      .items;
    expect(sub).toMatchObject({ autoScore: 3, status: 'SUBMITTED' });
    const graded = await put(`/submissions/${sub.id}/grade`, teacher.cookie, {
      manualScores: { [code]: 4 },
      version: sub.version,
    }).expect(200);
    expect(graded.body.score).toBe(7);

    const other = await newKid(inClass);
    await post(`/me/student/assignments/${id}/start`, other.cookie).expect(200);
    await post(`/me/student/assignments/${id}/submit`, other.cookie, {
      answers: { [order]: [steps[1]!, steps[0]!, steps[2]!] },
    }).expect(200);
    const wrong = (await get(`/assignments/${id}/submissions`, teacher.cookie)).body.items.find(
      (x: { studentId: string }) => x.studentId === other.id,
    );
    expect(wrong.autoScore).toBe(0);
  });

  it('takes a video or Scratch file with a project, for the pupil to add and the class teacher to read (LMS-25)', async () => {
    const inClass = await newClass(teacher.id, 640);
    const kid = await newKid(inClass);
    const stranger = await newKid(inClass);
    const draft = await post(`/classes/${inClass}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: 'Video robot',
      maxAttempts: 1,
    }).expect(201);
    await post(`/assignments/${draft.body.id}/publish`, teacher.cookie).expect(200);
    await post(`/me/student/assignments/${draft.body.id}/submit`, kid.cookie, {
      text: 'Video của em',
    }).expect(200);
    const sub = await h.prisma.submission.findFirstOrThrow({
      where: { assignmentId: draft.body.id },
    });
    const mp4 = Buffer.concat([
      Buffer.from([0, 0, 0, 0x18]),
      Buffer.from('ftypmp42'),
      Buffer.alloc(40, 1),
    ]);
    const path = `/record-files/SUBMISSION/${sub.id}`;
    const file = { fileName: 'robot.mp4', mimeType: 'video/mp4', size: mp4.length };
    await post(path, kid.cookie, { ...file, mimeType: 'text/html' }).expect(400);
    await post(path, stranger.cookie, file).expect(404);
    await post(path, teacher.cookie, file).expect(404);
    const created = await post(path, kid.cookie, file).expect(201);
    const sent = await fetch(created.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'video/mp4' },
      body: new Uint8Array(mp4),
    });
    expect(sent.status).toBe(200);
    await post(`/record-file/${created.body.id}/complete`, kid.cookie).expect(204);

    const listed = (await get(path, teacher.cookie).expect(200)).body.items;
    expect(listed).toEqual([expect.objectContaining({ fileName: 'robot.mp4', size: mp4.length })]);
    const link = (await get(`/record-file/${created.body.id}`, teacher.cookie).expect(200)).body
      .url as string;
    expect(Buffer.from(await (await fetch(link)).arrayBuffer())).toEqual(mp4);
    await get(path, otherTeacher.cookie).expect(404);
    await get(path, stranger.cookie).expect(404);

    // Once marked, nothing more is added.
    await put(`/submissions/${sub.id}/grade`, teacher.cookie, {
      manualScores: {
        'Hoàn thành yêu cầu': 4,
        'Sáng tạo': 2,
        'Trình bày, giải thích': 2,
        'Tư duy logic': 2,
      },
      version: (await get(`/assignments/${draft.body.id}/submissions`, teacher.cookie)).body
        .items[0].version,
    }).expect(200);
    await post(path, kid.cookie, file).expect(400);
  });

  it('prints the organisation certificate wording, set by curriculum managers only (LMS-33)', async () => {
    const wording = {
      title: 'Chứng nhận hoàn thành',
      message: 'Đã hoàn thành khóa học',
      signerName: 'Người ký giả',
      signerTitle: 'Giám đốc',
    };
    await put('/certificate-template', teacher.cookie, wording).expect(403);
    await put('/certificate-template', asAcademic, wording).expect(200);
    expect((await call(h, 'get', '/public/certificate-template').expect(200)).body).toEqual(
      wording,
    );
    await put('/certificate-template', asAcademic, { ...wording, title: 'x'.repeat(151) }).expect(
      400,
    );
    expect(
      await h.prisma.auditEvent.count({ where: { action: 'certificate.template_updated' } }),
    ).toBeGreaterThan(0);
  });
});

describe('P1 verification: chapter scores and certificates issued on completion', () => {
  const rubric = (scores: [number, number, number, number]) => ({
    'Hoàn thành yêu cầu': scores[0],
    'Sáng tạo': scores[1],
    'Trình bày, giải thích': scores[2],
    'Tư duy logic': scores[3],
  });

  async function project(inClass: string, extra: object = {}) {
    const draft = await post(`/classes/${inClass}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: `Dự án ${tag()}`,
      maxAttempts: 1,
      ...extra,
    }).expect(201);
    await post(`/assignments/${draft.body.id}/publish`, teacher.cookie).expect(200);
    return draft.body.id as string;
  }

  async function handInAndGrade(id: string, kid: Kid, scores: [number, number, number, number]) {
    await post(`/me/student/assignments/${id}/submit`, kid.cookie, { text: 'Bài của em' }).expect(
      200,
    );
    const sub = (await get(`/assignments/${id}/submissions`, teacher.cookie)).body.items.find(
      (s: { studentId: string }) => s.studentId === kid.id,
    );
    await put(`/submissions/${sub.id}/grade`, teacher.cookie, {
      manualScores: rubric(scores),
      version: sub.version,
    }).expect(200);
  }

  it('groups published scores by chapter in the gradebook (LMS-29)', async () => {
    const chapter = async (title: string) =>
      (await post(`/courses/${courseId}/chapters`, asAdmin, { title }).expect(201)).body
        .id as string;
    const one = await chapter(`Chương máy ${tag()}`);
    const two = await chapter(`Chương cảm biến ${tag()}`);
    await chapter(`Chương trống ${tag()}`);
    const inClass = await newClass(teacher.id, 700);
    const kid = await newKid(inClass);
    const quiet = await newKid(inClass);
    const a1 = await project(inClass, { chapterId: one });
    const a2 = await project(inClass, { chapterId: two });
    await handInAndGrade(a1, kid, [4, 2, 2, 2]); // 10/10
    await handInAndGrade(a2, kid, [2, 1, 1, 1]); // 5/10

    // Not published yet: the gradebook shows the score, but no chapter share.
    let book = (await get(`/classes/${inClass}/gradebook`, teacher.cookie).expect(200)).body;
    let row = book.rows.find((r: { studentId: string }) => r.studentId === kid.id);
    expect(row.chapters.map((c: { percent: number | null }) => c.percent)).toEqual([null, null]);

    await post(`/assignments/${a1}/grades/publish`, teacher.cookie).expect(200);
    await post(`/assignments/${a2}/grades/publish`, teacher.cookie).expect(200);
    book = (await get(`/classes/${inClass}/gradebook`, teacher.cookie).expect(200)).body;
    row = book.rows.find((r: { studentId: string }) => r.studentId === kid.id);
    const titleOf = async (chapterId: string) =>
      (await h.prisma.chapter.findUniqueOrThrow({ where: { id: chapterId } })).title;
    // Only chapters that have work, in course order; the empty chapter is left out.
    expect(row.chapters).toEqual([
      { title: await titleOf(one), percent: 100 },
      { title: await titleOf(two), percent: 50 },
    ]);
    expect(row.averagePercent).toBe(75);
    const silent = book.rows.find((r: { studentId: string }) => r.studentId === quiet.id);
    expect(silent.chapters.map((c: { percent: number | null }) => c.percent)).toEqual([null, null]);
    // A chapter of another course is refused.
    const otherCourse = (
      await post('/courses', asAdmin, {
        programId: (await h.prisma.course.findUniqueOrThrow({ where: { id: courseId } })).programId,
        code: `C-${tag()}`,
        name: 'Khóa khác',
        level: 2,
        ageMin: 6,
        ageMax: 12,
      }).expect(201)
    ).body.id as string;
    const foreign = (
      await post(`/courses/${otherCourse}/chapters`, asAdmin, { title: 'Lạ' }).expect(201)
    ).body.id as string;
    await post(`/classes/${inClass}/assignments`, teacher.cookie, {
      kind: 'PROJECT',
      title: 'Sai chương',
      chapterId: foreign,
    }).expect(400);
  });

  it('issues the certificate by itself when an eligible enrolment is completed (LMS-33)', async () => {
    const inClass = await newClass(teacher.id, 760);
    const good = await newKid(inClass);
    const absent = await newKid(inClass);
    const id = await project(inClass);
    await handInAndGrade(id, good, [4, 2, 2, 2]);
    await post(`/assignments/${id}/grades/publish`, teacher.cookie).expect(200);
    await post(`/assignments/${id}/close`, teacher.cookie).expect(200);
    const sessions = await h.prisma.classSession.findMany({ where: { classId: inClass } });
    for (const s of sessions) {
      await h.prisma.classSession.update({ where: { id: s.id }, data: { status: 'COMPLETED' } });
      await h.prisma.attendance.create({
        data: {
          sessionId: s.id,
          studentId: good.id,
          enrollmentId: good.enrollmentId,
          status: 'PRESENT',
          recordedBy: teacher.id,
        },
      });
    }

    await post(`/enrollments/${good.enrollmentId}/complete`, asAcademic).expect(200);
    // Not eligible: the enrolment still completes, without a certificate and without an error.
    await post(`/enrollments/${absent.enrollmentId}/complete`, asAcademic).expect(200);

    const list = (await get(`/classes/${inClass}/certificates`, asAcademic).expect(200)).body;
    const of = (kid: Kid) =>
      list.items.find((i: { enrollmentId: string }) => i.enrollmentId === kid.enrollmentId);
    expect(of(good).certificate).toMatchObject({ revoked: false });
    expect(of(good).certificate.code).toMatch(/^FT-[0-9A-F]{12}$/);
    expect(of(absent).certificate).toBeNull();
    expect(of(absent).problems.length).toBeGreaterThan(0);
    expect(
      (await get('/me/student/certificates', good.cookie).expect(200)).body.items,
    ).toHaveLength(1);
    expect(
      await h.prisma.auditEvent.count({
        where: { objectId: of(good).certificate.id },
      }),
    ).toBeGreaterThanOrEqual(1);
  });
});
