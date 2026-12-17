import { randomUUID } from 'node:crypto';
import {
  call,
  createUser,
  type Harness,
  signIn,
  signInAs,
  startApp,
  type TestUser,
} from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asAcademic: string; // north
let asSouthAcademic: string;
let courseId: string;
let chapterId: string;

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const patch = (path: string, cookie: string, body: object) =>
  call(h, 'patch', path, cookie).send(body);

type Teacher = TestUser & { cookie: string };
async function newTeacher(branchId = north.id): Promise<Teacher> {
  const user = await createUser(h, { grants: [{ role: 'TEACHER', branchId }] });
  return { ...user, cookie: await signIn(h, user.email) };
}

/** Creates, submits and publishes a lesson version (author and reviewer are different people). */
async function publishedLesson(title: string, content: string, items: object[] = []) {
  const lesson = await post(`/chapters/${chapterId}/lessons`, asAcademic, { title }).expect(201);
  const lessonId = lesson.body.id as string;
  const versionId = await publishVersion(lessonId, content, items);
  return { lessonId, versionId };
}
async function publishVersion(lessonId: string, content: string, items: object[] = []) {
  const draft = (await post(`/lessons/${lessonId}/versions`, asAcademic).expect(201)).body;
  await put(`/versions/${draft.id}`, asAcademic, {
    title: 'Bài',
    content,
    items,
    revision: draft.revision,
  }).expect(200);
  await post(`/versions/${draft.id}/submit`, asAcademic).expect(200);
  const revision = (await h.prisma.lessonVersion.findUniqueOrThrow({ where: { id: draft.id } }))
    .revision;
  await post(`/versions/${draft.id}/publish`, asAdmin, { revision }).expect(200);
  return draft.id as string;
}

/** A class of `sessions` weekly sessions; times are moved by `place` afterwards. */
async function newClass(
  teacher: Teacher,
  extra: { assistantIds?: string[]; sessions?: number } = {},
) {
  const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
    201,
  );
  const first = new Date(Date.now() + 400 * DAY + 7 * HOUR);
  const res = await post('/classes', asAdmin, {
    branchId: north.id,
    courseId,
    code: `T-${tag()}`.toUpperCase(),
    name: 'Lớp dạy',
    capacity: 10,
    teacherId: teacher.id,
    assistantIds: extra.assistantIds ?? [],
    startDate: first.toISOString().slice(0, 10),
    sessions: extra.sessions ?? 3,
    rules: [
      { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
    ],
  }).expect(201);
  const detail = (await get(`/classes/${res.body.id}`, asAdmin).expect(200)).body;
  return { classId: res.body.id as string, sessions: detail.sessions as { id: string }[] };
}
/** Moves a session in time (direct database change: the API forbids moving the past). */
const place = (sessionId: string, startsInMs: number, lengthMs = HOUR) =>
  h.prisma.classSession.update({
    where: { id: sessionId },
    data: {
      startsAt: new Date(Date.now() + startsInMs),
      endsAt: new Date(Date.now() + startsInMs + lengthMs),
    },
  });
const attach = (sessionId: string, lessonId: string | null, cookie = asAcademic) =>
  put(`/sessions/${sessionId}/lesson`, cookie, { lessonId });

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `G-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  const admin = await createUser(h, { grants: [{ role: 'ADMIN' }] });
  asAdmin = await signInAs(h, admin);
  const academic = async (branchId: string) =>
    signIn(h, (await createUser(h, { grants: [{ role: 'ACADEMIC', branchId }] })).email);
  asAcademic = await academic(north.id);
  asSouthAcademic = await academic(south.id);
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'Robotics',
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
  chapterId = (await post(`/courses/${courseId}/chapters`, asAdmin, { title: 'Chương 1' })).body.id;
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('attaching a lesson to a session', () => {
  it('is done by academic staff with a published lesson of the same course', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    const { lessonId } = await publishedLesson('Bài 1', '<p>Nội dung</p>');
    const unpublished = await post(`/chapters/${chapterId}/lessons`, asAcademic, {
      title: 'Chưa công bố',
    }).expect(201);

    await attach(sessions[0]!.id, lessonId).expect(200);
    const refused = await attach(sessions[1]!.id, unpublished.body.id);
    expect([refused.status, refused.body.code]).toEqual([400, 'NO_PUBLISHED_VERSION']);

    const otherProgram = await post('/programs', asAdmin, {
      code: `P-${tag()}`,
      name: 'Khác',
      area: 'x',
    });
    const other = await post('/courses', asAdmin, {
      programId: otherProgram.body.id,
      code: `C-${tag()}`,
      name: 'Khóa khác',
      level: 1,
      ageMin: 6,
      ageMax: 12,
    });
    const otherChapter = await post(`/courses/${other.body.id}/chapters`, asAdmin, {
      title: 'x',
    });
    const foreign = await post(`/chapters/${otherChapter.body.id}/lessons`, asAdmin, {
      title: 'Bài khóa khác',
    });
    await attach(sessions[1]!.id, foreign.body.id).then((r) => expect(r.status).toBe(400));

    await attach(sessions[0]!.id, lessonId, t.cookie).expect(403);
    await attach(sessions[0]!.id, lessonId, asSouthAcademic).expect(404);
    await attach(sessions[0]!.id, null).expect(200); // detach
  });

  it('shows on the class page which lesson each session has', async () => {
    const t = await newTeacher();
    const { classId, sessions } = await newClass(t);
    const { lessonId } = await publishedLesson('Bài hiển thị', '<p>x</p>');
    await attach(sessions[0]!.id, lessonId).expect(200);

    const detail = await get(`/classes/${classId}`, asAcademic).expect(200);
    const titles = detail.body.sessions.map((s: { lessonTitle: string | null }) => s.lessonTitle);
    expect(titles).toEqual(['Bài hiển thị', null, null]);
  });

  it('refuses a session that is over or cancelled', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    const { lessonId } = await publishedLesson('Bài', '<p>x</p>');
    await post(`/sessions/${sessions[0]!.id}/cancel`, asAcademic, { reason: 'Nghỉ' }).expect(200);
    await attach(sessions[0]!.id, lessonId).then((r) => expect(r.status).toBe(409));
    await h.prisma.classSession.update({
      where: { id: sessions[1]!.id },
      data: { status: 'COMPLETED' },
    });
    await attach(sessions[1]!.id, lessonId).then((r) => expect(r.status).toBe(409));
  });

  it('can follow the course order with one action, without touching what is set', async () => {
    const t = await newTeacher();
    const { classId, sessions } = await newClass(t, { sessions: 4 });
    const first = await publishedLesson('Bài một', '<p>1</p>');
    const unpublishedId = (
      await post(`/chapters/${chapterId}/lessons`, asAcademic, { title: 'Bài nháp' }).expect(201)
    ).body.id as string;
    const third = await publishedLesson('Bài ba', '<p>3</p>');
    const tree = (await get(`/courses/${courseId}`, asAcademic)).body.chapters as {
      lessons: { id: string; published: boolean }[];
    }[];
    const order = tree
      .flatMap((c) => c.lessons)
      .filter((l) => l.published)
      .map((l) => l.id);
    expect(order).toEqual(expect.arrayContaining([first.lessonId, third.lessonId]));

    // A hand-made choice stays.
    await attach(sessions[1]!.id, third.lessonId).expect(200);
    const res = await post(`/classes/${classId}/lessons/auto`, asAcademic).expect(200);
    const used = new Map(
      (await h.prisma.sessionLesson.findMany({ where: { session: { classId } } })).map((u) => [
        u.sessionId,
        u.lessonId,
      ]),
    );
    expect(used.get(sessions[0]!.id)).toBe(order[0]);
    expect(used.get(sessions[1]!.id)).toBe(third.lessonId); // not overwritten
    expect(used.get(sessions[2]!.id)).toBe(order[2]);
    expect(used.get(sessions[3]!.id)).toBe(order[3]);
    expect(res.body.assigned).toBe(3);
    expect([...used.values()]).not.toContain(unpublishedId);
    await post(`/classes/${classId}/lessons/auto`, t.cookie).expect(403);
  });
});

describe('opening the lesson of a session', () => {
  async function ready(startsInMs = -10 * 60_000) {
    const t = await newTeacher();
    const { classId, sessions } = await newClass(t);
    const content = '<h2>Mở đầu</h2><p onclick="x()">Nội dung</p><script>alert(1)</script>';
    const lesson = await publishedLesson('Bài cảm biến', content);
    await attach(sessions[0]!.id, lesson.lessonId).expect(200);
    await place(sessions[0]!.id, startsInMs);
    return { t, classId, sessionId: sessions[0]!.id, ...lesson };
  }

  it('gives the teacher the lesson, cleaned, with what they may do now', async () => {
    const { t, sessionId, versionId } = await ready();
    const res = await get(`/sessions/${sessionId}/lesson`, t.cookie).expect(200);
    expect(res.body).toMatchObject({
      assigned: true,
      lessonTitle: 'Bài cảm biến',
      pinned: false,
      canTeach: true,
    });
    expect(res.body.version.id).toBe(versionId);
    expect(res.body.version.content).toBe('<h2>Mở đầu</h2><p>Nội dung</p>');
  });

  it('says plainly when nothing is attached, and refuses others', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    await place(sessions[0]!.id, 2 * HOUR);
    await get(`/sessions/${sessions[0]!.id}/lesson`, t.cookie).expect(200, { assigned: false });
    const other = await newTeacher();
    await get(`/sessions/${sessions[0]!.id}/lesson`, other.cookie).expect(404);
    await get(`/sessions/${sessions[0]!.id}/lesson`, asSouthAcademic).expect(404);
  });

  it.each([
    ['more than 7 days ahead', 8 * DAY, 403],
    ['6 days ahead', 6 * DAY, 200],
    ['over, but within a day', -(HOUR + 12 * HOUR), 200],
    ['over for more than a day', -(3 * DAY), 403],
  ])('is %s', async (_name, startsIn, status) => {
    const { t, sessionId } = await ready(startsIn);
    const res = await get(`/sessions/${sessionId}/lesson`, t.cookie);
    expect(res.status).toBe(status);
    if (status === 403) expect(res.body.code).toBe('OUTSIDE_WINDOW');
  });

  it('is open to the academic office at any time, and to the assistant in the window', async () => {
    const assistant = await newTeacher();
    const t = await newTeacher();
    const { sessions } = await newClass(t, { assistantIds: [assistant.id] });
    const lesson = await publishedLesson('Bài', '<p>x</p>');
    await attach(sessions[0]!.id, lesson.lessonId).expect(200);
    await place(sessions[0]!.id, 20 * DAY);
    await get(`/sessions/${sessions[0]!.id}/lesson`, asAcademic).expect(200);
    await get(`/sessions/${sessions[0]!.id}/lesson`, assistant.cookie).then((r) =>
      expect(r.status).toBe(403),
    );
    await place(sessions[0]!.id, DAY);
    await get(`/sessions/${sessions[0]!.id}/lesson`, assistant.cookie).expect(200);
  });

  it('is closed to a replaced teacher at once', async () => {
    const { t, classId, sessionId } = await ready(2 * HOUR);
    const next = await newTeacher();
    await put(`/classes/${classId}/teachers`, asAcademic, {
      teacherId: next.id,
      assistantIds: [],
    }).expect(200);
    await get(`/sessions/${sessionId}/lesson`, t.cookie).expect(404);
    await get(`/sessions/${sessionId}/lesson`, next.cookie).expect(200);
  });

  it('shows a taught session the version it was taught with, not a later one', async () => {
    const { t, classId, sessionId, lessonId, versionId } = await ready();
    const other = (await get(`/classes/${classId}`, asAdmin)).body.sessions[1].id as string;
    await attach(other, lessonId).expect(200);
    await place(other, 2 * HOUR);

    await post(`/sessions/${sessionId}/confirm`, asAcademic).expect(200);
    await post(`/sessions/${sessionId}/start`, t.cookie).expect(200);
    const newer = await publishVersion(lessonId, '<h2>Bản hai</h2>');

    const taught = (await get(`/sessions/${sessionId}/lesson`, t.cookie).expect(200)).body;
    expect(taught.pinned).toBe(true);
    expect(taught.version.id).toBe(versionId);
    expect(taught.version.content).toContain('Mở đầu');
    const upcoming = (await get(`/sessions/${other}/lesson`, t.cookie).expect(200)).body;
    expect(upcoming.pinned).toBe(false);
    expect(upcoming.version.id).toBe(newer);

    const pinned = await h.prisma.sessionLesson.findUniqueOrThrow({ where: { sessionId } });
    expect(pinned.versionId).toBe(versionId);
    await attach(sessionId, lessonId).then((r) => expect(r.status).toBe(409));
  });

  it('never creates attendance', async () => {
    const { t, sessionId } = await ready();
    await get(`/sessions/${sessionId}/lesson`, t.cookie).expect(200);
    await put(`/sessions/${sessionId}/lesson/progress`, t.cookie, {
      doneSlides: [0],
      totalSlides: 3,
      note: 'ok',
    }).expect(200);
    expect(await h.prisma.attendance.count({ where: { sessionId } })).toBe(0);
  });
});

describe('files of the lesson', () => {
  const PDF = Buffer.from('%PDF-1.7\nslides\n');
  async function fileFor(cookie: string, courseOf = courseId) {
    const ticket = await post(`/courses/${courseOf}/resources`, cookie, {
      fileName: 'slide.pdf',
      mimeType: 'application/pdf',
      size: PDF.length,
    }).expect(201);
    await fetch(ticket.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'application/pdf' },
      body: new Uint8Array(PDF),
    });
    await post(`/resources/${ticket.body.id}/complete`, cookie).expect(200);
    return ticket.body.id as string;
  }

  it('open through a short URL only for the file of this session’s version, in the window', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    const resourceId = await fileFor(asAcademic);
    const stranger = await fileFor(asAcademic);
    const lesson = await publishedLesson('Bài có tệp', '<p>x</p>', [
      { kind: 'FILE', title: 'Slide', resourceId },
    ]);
    await attach(sessions[0]!.id, lesson.lessonId).expect(200);
    await place(sessions[0]!.id, HOUR);

    const url = `/sessions/${sessions[0]!.id}/lesson/files`;
    const ok = await get(`${url}/${resourceId}`, t.cookie).expect(200);
    expect(new URL(ok.body.url).searchParams.get('X-Amz-Expires')).toBe('300');
    expect((await fetch(ok.body.url)).status).toBe(200);
    await get(`${url}/${stranger}`, t.cookie).expect(404);
    await get(`${url}/${resourceId}`, (await newTeacher()).cookie).expect(404);
    await place(sessions[0]!.id, 9 * DAY);
    await get(`${url}/${resourceId}`, t.cookie).expect(403);
  });
});

describe('progress and the teacher’s note', () => {
  async function running() {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    await place(sessions[0]!.id, -10 * 60_000);
    return { t, sessionId: sessions[0]!.id };
  }
  const save = (id: string, cookie: string, body: object) =>
    put(`/sessions/${id}/lesson/progress`, cookie, body);

  it('is kept once per session and replaced by each save', async () => {
    const { t, sessionId } = await running();
    await save(sessionId, t.cookie, {
      doneSlides: [0, 1],
      totalSlides: 5,
      note: 'Lớp hào hứng',
    }).expect(200);
    await save(sessionId, t.cookie, { doneSlides: [0, 1, 2], totalSlides: 5 }).expect(200);
    const log = await h.prisma.learningLog.findMany({ where: { sessionId } });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ doneSlides: [0, 1, 2], totalSlides: 5, note: null });
    const read = await get(`/sessions/${sessionId}/lesson`, t.cookie).expect(200);
    expect(read.body).toMatchObject({ assigned: false });
  });

  it.each([
    ['a slide that does not exist', { doneSlides: [5], totalSlides: 5 }],
    ['the same slide twice', { doneSlides: [1, 1], totalSlides: 5 }],
    ['a negative slide', { doneSlides: [-1], totalSlides: 5 }],
    ['a note that is too long', { doneSlides: [], totalSlides: 5, note: 'x'.repeat(2001) }],
  ])('is refused with %s', async (_name, body) => {
    const { t, sessionId } = await running();
    await save(sessionId, t.cookie, body).expect(400);
  });

  it('is only for the teacher, inside the teaching window', async () => {
    const { t, sessionId } = await running();
    const body = { doneSlides: [0], totalSlides: 2 };
    await save(sessionId, asAcademic, body).expect(403); // the office reads, it does not teach
    await save(sessionId, (await newTeacher()).cookie, body).expect(404);

    await place(sessionId, 2 * HOUR);
    const early = await save(sessionId, t.cookie, body);
    expect([early.status, early.body.code]).toEqual([403, 'OUTSIDE_WINDOW']);
    await place(sessionId, -3 * DAY);
    await save(sessionId, t.cookie, body).then((r) => expect(r.status).toBe(403));
  });

  it('is refused for a cancelled session', async () => {
    const { t, sessionId } = await running();
    await h.prisma.classSession.update({ where: { id: sessionId }, data: { status: 'CANCELLED' } });
    await save(sessionId, t.cookie, { doneSlides: [], totalSlides: 1 }).then((r) =>
      expect([r.status, r.body.code]).toEqual([409, 'SESSION_CANCELLED']),
    );
  });
});

describe('links to outside software', () => {
  const link = (url: string, title = 'Phần mềm') => ({ kind: 'LINK', title, url });

  it('are managed by administrators only, and only real domain names', async () => {
    const add = (body: object, cookie = asAdmin) => post('/allowed-hosts', cookie, body);
    const made = await add({
      host: ` ${tag()}.Example.org `,
      name: 'Scratch',
      subdomains: false,
    }).expect(201);
    expect(made.body.host).toMatch(/^[a-z0-9]+\.example\.org$/);
    await add({ host: made.body.host, name: 'again' }).then((r) => expect(r.status).toBe(409));
    for (const bad of ['localhost', '127.0.0.1', 'https://scratch.mit.edu', 'a.b:8080', 'mit']) {
      const res = await add({ host: bad, name: 'x' });
      expect([res.status, res.body.code]).toEqual([400, 'INVALID_HOST']);
    }
    await add({ host: `${tag()}.example.org`, name: 'x' }, asAcademic).expect(403);
    await get('/allowed-hosts', asAcademic).expect(403);
    const list = await get('/allowed-hosts', asAdmin).expect(200);
    expect(list.body.items.map((e: { host: string }) => e.host)).toContain(made.body.host);
  });

  it('open only when the host is approved, and stop when it is switched off', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    const host = `${tag()}.example.org`;
    const lesson = await publishedLesson('Bài có link', '<p>x</p>', [
      link(`https://${host}/projects/1`, 'Duyệt'),
      link(`https://sub.${host}/x`, 'Tên miền con'),
      link(`https://${host}.evil.example/x`, 'Giống tên'),
      link(`https://other-${tag()}.example.net/`, 'Chưa duyệt'),
    ]);
    await attach(sessions[0]!.id, lesson.lessonId).expect(200);
    await place(sessions[0]!.id, HOUR);
    const allowed = async () =>
      (
        (await get(`/sessions/${sessions[0]!.id}/lesson`, t.cookie).expect(200)).body.version
          .items as { title: string; allowed: boolean }[]
      ).map((i) => [i.title, i.allowed]);

    expect(await allowed()).toEqual([
      ['Duyệt', false],
      ['Tên miền con', false],
      ['Giống tên', false],
      ['Chưa duyệt', false],
    ]);
    const entry = await post('/allowed-hosts', asAdmin, { host, name: 'Phần mềm' }).expect(201);
    expect(await allowed()).toEqual([
      ['Duyệt', true],
      ['Tên miền con', false],
      ['Giống tên', false],
      ['Chưa duyệt', false],
    ]);
    await patch(`/allowed-hosts/${entry.body.id}`, asAdmin, {
      name: 'Phần mềm',
      subdomains: true,
      active: true,
      version: entry.body.version,
    }).expect(200);
    expect((await allowed())[1]).toEqual(['Tên miền con', true]);
    await patch(`/allowed-hosts/${entry.body.id}`, asAdmin, {
      name: 'Phần mềm',
      subdomains: true,
      active: false,
      version: entry.body.version + 1,
    }).expect(200);
    expect((await allowed()).every(([, ok]) => ok === false)).toBe(true);
  });
});

describe('the teacher dashboard', () => {
  it('lists the teacher’s own work only', async () => {
    const t = await newTeacher();
    const other = await newTeacher();
    const mine = await newClass(t);
    const theirs = await newClass(other);
    const lesson = await publishedLesson('Hôm nay', '<p>x</p>');
    await attach(mine.sessions[0]!.id, lesson.lessonId).expect(200);

    await place(mine.sessions[0]!.id, -3 * HOUR, HOUR); // ended: attendance is waiting
    await place(mine.sessions[1]!.id, 4 * HOUR); // soon, without a lesson
    await place(theirs.sessions[0]!.id, -3 * HOUR);
    const kid = await post('/students', asAdmin, {
      name: `HV ${tag()}`,
      birthDate: '2019-01-01',
      branchId: north.id,
    });
    await post(`/classes/${mine.classId}/enrollments`, asAdmin, { studentId: kid.body.id }).expect(
      201,
    );

    const res = await get('/teacher/dashboard', t.cookie).expect(200);
    const ids = (list: { id: string }[]) => list.map((s) => s.id);
    expect(ids(res.body.pendingAttendance)).toEqual([mine.sessions[0]!.id]);
    expect(ids(res.body.withoutLesson)).toContain(mine.sessions[1]!.id);
    expect(ids(res.body.withoutLesson)).not.toContain(mine.sessions[0]!.id);
    expect(res.body.classes.map((c: { id: string }) => c.id)).toEqual([mine.classId]);
    expect(JSON.stringify(res.body)).not.toContain(theirs.classId);
    await get('/teacher/dashboard', asAcademic).expect(403);
    await get('/teacher/dashboard', asSouthAcademic).expect(403);
  });
});

describe('closing the gaps found by the security review', () => {
  it('keeps the version once the teacher has saved progress, even before the session is started', async () => {
    const t = await newTeacher();
    const { sessions } = await newClass(t);
    const { lessonId, versionId } = await publishedLesson('Bài ghim', '<h2>Bản một</h2>');
    await attach(sessions[0]!.id, lessonId).expect(200);
    await place(sessions[0]!.id, -10 * 60_000);
    await put(`/sessions/${sessions[0]!.id}/lesson/progress`, t.cookie, {
      doneSlides: [0],
      totalSlides: 2,
    }).expect(200);

    await publishVersion(lessonId, '<h2>Bản hai</h2>');
    const read = (await get(`/sessions/${sessions[0]!.id}/lesson`, t.cookie).expect(200)).body;
    expect(read.pinned).toBe(true);
    expect(read.version.id).toBe(versionId);
    await attach(sessions[0]!.id, lessonId).then((r) => expect(r.status).toBe(409));
  });

  it('lets only the session’s teacher write progress and the note, not an assistant', async () => {
    const assistant = await newTeacher();
    const t = await newTeacher();
    const { sessions } = await newClass(t, { assistantIds: [assistant.id] });
    await place(sessions[0]!.id, -10 * 60_000);
    const body = { doneSlides: [], totalSlides: 2, note: 'ghi đè' };
    await put(`/sessions/${sessions[0]!.id}/lesson/progress`, assistant.cookie, body).then((r) =>
      expect(r.status).toBe(403),
    );
    await put(`/sessions/${sessions[0]!.id}/lesson/progress`, t.cookie, body).expect(200);
  });
});

describe('pupils (P1 verification)', () => {
  async function pupil(classId?: string) {
    const student = (
      await post('/students', asAdmin, {
        name: `Học viên ${tag()}`,
        birthDate: '2016-05-20',
        branchId: north.id,
      }).expect(201)
    ).body;
    const user = await createUser(h, { grants: [{ role: 'STUDENT' }] });
    await h.prisma.student.update({ where: { id: student.id }, data: { userId: user.id } });
    if (classId)
      await post(`/classes/${classId}/enrollments`, asAdmin, { studentId: student.id }).expect(201);
    return { id: student.id as string, cookie: await signIn(h, user.email) };
  }

  it('open the materials of lessons already taught, through approved links only, and each visit is kept (LMS-21)', async () => {
    const t = await newTeacher();
    const { classId, sessions } = await newClass(t);
    const host = `${tag()}.example.org`;
    await post('/allowed-hosts', asAdmin, { host, name: 'Phần mềm học' }).expect(201);
    const lesson = await publishedLesson('Bài học liệu', '<p>x</p>', [
      { kind: 'LINK', title: 'Mở phần mềm', url: `https://${host}/p/1` },
      { kind: 'LINK', title: 'Lạ', url: `https://other-${tag()}.example.net/` },
    ]);
    await attach(sessions[0]!.id, lesson.lessonId).expect(200);
    await attach(sessions[1]!.id, lesson.lessonId).expect(200);
    const kid = await pupil(classId);
    const outsider = await pupil();
    expect((await get('/me/student/materials', kid.cookie).expect(200)).body.items).toEqual([]); // nothing taught yet

    // The teacher starts the session: its lesson version is pinned and the class may see it.
    await place(sessions[0]!.id, -10 * 60_000);
    await post(`/sessions/${sessions[0]!.id}/confirm`, asAcademic).expect(200);
    await post(`/sessions/${sessions[0]!.id}/start`, t.cookie).expect(200);
    const items = (await get('/me/student/materials', kid.cookie).expect(200)).body.items;
    expect(items).toHaveLength(1);
    const entries = items[0].entries as { id: string; title: string }[];
    const approved = entries.find((e) => e.title === 'Mở phần mềm')!;
    const strange = entries.find((e) => e.title === 'Lạ')!;
    const open = (itemId: string, cookie = kid.cookie, sessionId = sessions[0]!.id) =>
      post(`/me/student/materials/${sessionId}/items/${itemId}/open`, cookie);
    expect((await open(approved.id).expect(200)).body.url).toBe(`https://${host}/p/1`);
    await open(strange.id).expect(404);
    await open(approved.id, outsider.cookie).expect(404);
    await open(approved.id, kid.cookie, sessions[1]!.id).expect(404); // not taught yet
    const visits = await h.prisma.materialAccess.findMany({ where: { studentId: kid.id } });
    expect(visits).toEqual([
      expect.objectContaining({ sessionId: sessions[0]!.id, itemTitle: 'Mở phần mềm' }),
    ]);
    await get('/me/student/materials', t.cookie).expect(403);
  });

  it('ask to join a class with its code; staff then enrol them (LMS-08, D-063)', async () => {
    const t = await newTeacher();
    const other = await newTeacher();
    const { classId } = await newClass(t);
    await post(`/classes/${classId}/join-code`, other.cookie).expect(404);
    const first = (await post(`/classes/${classId}/join-code`, t.cookie).expect(201)).body;
    expect(first.code).toMatch(/^[0-9A-F]{8}$/);
    const second = (await post(`/classes/${classId}/join-code`, t.cookie).expect(201)).body;
    const kid = await pupil();
    const join = (code: string) => post('/me/student/join-class', kid.cookie, { code });
    if (first.code !== second.code) await join(first.code).expect(400); // a new code replaces the old
    await join(second.code.toLowerCase()).then((r) => expect([200, 201, 204]).toContain(r.status));
    await join(second.code).then((r) => expect([200, 201, 204]).toContain(r.status));
    const tickets = await h.prisma.ticket.findMany({ where: { studentId: kid.id } });
    expect(tickets).toHaveLength(1); // asked once, waiting for staff
    expect(tickets[0]).toMatchObject({ branchId: north.id, status: 'OPEN' });
    expect(await h.prisma.enrollment.count({ where: { studentId: kid.id } })).toBe(0);
    await join('FFFFFFFF').expect(400);
    await post('/me/student/join-class', t.cookie, { code: second.code }).expect(403);
  });
});
