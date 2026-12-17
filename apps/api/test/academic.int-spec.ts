import { randomInt, randomUUID } from 'node:crypto';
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
let asNorth: string; // ACADEMIC, north
let asSouth: string; // ACADEMIC, south
let courseId: string;
let otherCourseId: string;

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const patch = (path: string, cookie: string, body: object) =>
  call(h, 'patch', path, cookie).send(body);

/** The Vietnamese calendar date and ISO weekday `offsetDays` from now. */
function localDay(offsetDays: number) {
  const date = new Date(Date.now() + offsetDays * DAY + 7 * 60 * 60_000);
  return { date: date.toISOString().slice(0, 10), weekday: date.getUTCDay() || 7 };
}

type Teacher = TestUser & { cookie: string };

async function newTeacher(branchId = north.id): Promise<Teacher> {
  const user = await createUser(h, { grants: [{ role: 'TEACHER', branchId }] });
  return { ...user, cookie: await signIn(h, user.email) };
}
async function newRoom(branchId = north.id) {
  const res = await post('/rooms', asAdmin, { branchId, name: `Phòng ${tag()}` }).expect(201);
  return res.body.id as string;
}

interface ClassOptions {
  branchId?: string;
  courseId?: string;
  teacherId?: string;
  roomId?: string;
  capacity?: number;
  startDay?: number; // days from today
  start?: string;
  end?: string;
  sessions?: number;
  assistantIds?: string[];
  cookie?: string;
  code?: string;
}
async function createClass(o: ClassOptions = {}) {
  const teacher = o.teacherId ? { id: o.teacherId } : await newTeacher(o.branchId);
  const roomId = o.roomId ?? (await newRoom(o.branchId));
  const day = localDay(o.startDay ?? 30);
  const res = await post('/classes', o.cookie ?? asAdmin, {
    branchId: o.branchId ?? north.id,
    courseId: o.courseId ?? courseId,
    code: o.code ?? `L-${tag()}`.toUpperCase(),
    name: 'Lớp giả lập',
    capacity: o.capacity ?? 10,
    teacherId: teacher.id,
    assistantIds: o.assistantIds ?? [],
    startDate: day.date,
    sessions: o.sessions ?? 3,
    rules: [{ weekday: day.weekday, start: o.start ?? '17:30', end: o.end ?? '19:00', roomId }],
  });
  return { res, teacherId: teacher.id, roomId };
}
async function classDetail(id: string, cookie = asAdmin) {
  return (await get(`/classes/${id}`, cookie).expect(200)).body;
}
async function newStudent(branchId = north.id, birthDate = '2016-05-20') {
  const res = await post('/students', asAdmin, {
    name: `Học viên ${tag()}`,
    birthDate,
    branchId,
  }).expect(201);
  return res.body as { id: string; code: string };
}
const enroll = (classId: string, studentId: string, cookie = asAdmin, extra: object = {}) =>
  post(`/classes/${classId}/enrollments`, cookie, { studentId, ...extra });

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `F-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  const admin = await createUser(h, { grants: [{ role: 'ADMIN' }] });
  asAdmin = await signInAs(h, admin);
  const academic = async (branchId: string) =>
    signIn(h, (await createUser(h, { grants: [{ role: 'ACADEMIC', branchId }] })).email);
  asNorth = await academic(north.id);
  asSouth = await academic(south.id);
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'Robotics',
  });
  const course = (name: string) =>
    post('/courses', asAdmin, {
      programId: program.body.id,
      code: `C-${tag()}`,
      name,
      level: 1,
      ageMin: 6,
      ageMax: 12,
    }).expect(201);
  courseId = (await course('Cấp 1')).body.id;
  otherCourseId = (await course('Cấp khác')).body.id;
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('classes and generated sessions', () => {
  it('creates a class with its sessions in Vietnamese time', async () => {
    const { res } = await createClass({ start: '17:30', end: '19:00', sessions: 3 });
    expect(res.status).toBe(201);
    const klass = await classDetail(res.body.id);
    expect(klass.sessions.map((s: { number: number }) => s.number)).toEqual([1, 2, 3]);
    const first = new Date(klass.sessions[0].startsAt);
    expect(first.getUTCHours() * 60 + first.getUTCMinutes()).toBe(10 * 60 + 30); // 17:30 +07:00
    expect(klass.sessions[1].startsAt > klass.sessions[0].startsAt).toBe(true);
    expect(klass.sessions.every((s: { status: string }) => s.status === 'PLANNED')).toBe(true);
    expect(klass).toMatchObject({ capacity: 10, seatsTaken: 0 });
  });

  it.each([
    ['no weekly rule', { rules: [] }],
    ['a weekday that does not exist', { weekday: 9 }],
    ['a lesson shorter than 30 minutes', { end: '17:45' }],
    ['capacity 0', { capacity: 0 }],
    ['capacity 61', { capacity: 61 }],
    ['more than 200 sessions', { sessions: 201 }],
  ])('is refused with %s', async (_name, change) => {
    const { teacherId, roomId } = await createClass({ sessions: 1 });
    const { weekday, end, rules, ...top } = change as Record<string, unknown>;
    await post('/classes', asAdmin, {
      branchId: north.id,
      courseId,
      code: `L-${tag()}`,
      name: 'x',
      capacity: 10,
      teacherId,
      startDate: localDay(60).date,
      sessions: 3,
      rules: rules ?? [{ weekday: weekday ?? 1, start: '17:30', end: end ?? '19:00', roomId }],
      ...top,
    }).expect(400);
  });

  it('only takes a teacher and a room of that branch', async () => {
    const elsewhere = await newTeacher(south.id);
    expect((await createClass({ teacherId: elsewhere.id })).res.status).toBe(400);
    const parent = await createUser(h, { grants: [{ role: 'PARENT' }] });
    expect((await createClass({ teacherId: parent.id })).res.status).toBe(400);
    expect((await createClass({ roomId: await newRoom(south.id) })).res.status).toBe(400);
  });

  it('refuses a double booking of a room or a teacher and creates nothing', async () => {
    const first = await createClass({ startDay: 40 });
    const code = `L-${tag()}`.toUpperCase();
    const clash = await createClass({
      startDay: 40,
      roomId: first.roomId,
      start: '18:00',
      end: '19:30',
      code,
    });
    expect([clash.res.status, clash.res.body.code]).toEqual([409, 'SCHEDULE_CONFLICT']);
    expect(clash.res.body.details[0]).toMatchObject({ kind: 'ROOM' });
    expect(await h.prisma.schoolClass.count({ where: { code } })).toBe(0);

    const sameTeacher = await createClass({
      startDay: 40,
      teacherId: first.teacherId,
      start: '18:00',
      end: '19:30',
    });
    expect(sameTeacher.res.body.details[0]).toMatchObject({ kind: 'TEACHER' });

    const adjacent = await createClass({
      startDay: 40,
      roomId: first.roomId,
      start: '19:00',
      end: '20:30',
    });
    expect(adjacent.res.status).toBe(201); // back to back is fine
  });

  it('lets only one of two simultaneous bookings win', async () => {
    const room = await newRoom();
    const results = await Promise.all([
      createClass({ roomId: room, startDay: 50 }),
      createClass({ roomId: room, startDay: 50 }),
    ]);
    expect(results.map((r) => r.res.status).sort()).toEqual([201, 409]);
  });

  it('is limited to the branches of the person managing it', async () => {
    const mine = await createClass({ cookie: asNorth });
    expect(mine.res.status).toBe(201);
    const theirs = await createClass({ branchId: south.id });
    await get(`/classes/${theirs.res.body.id}`, asNorth).expect(404);
    await get(`/classes/${theirs.res.body.id}`, asSouth).expect(200);
    expect((await createClass({ branchId: south.id, cookie: asNorth })).res.status).toBe(403);
    const list = await get('/classes?pageSize=100', asNorth).expect(200);
    const ids = list.body.items.map((c: { id: string }) => c.id);
    expect(ids).toContain(mine.res.body.id);
    expect(ids).not.toContain(theirs.res.body.id);
  });

  it('is visible to the director but not changeable by them', async () => {
    const director = await createUser(h, { grants: [{ role: 'DIRECTOR' }] });
    const asDirector = await signInAs(h, director);
    await get('/classes', asDirector).expect(200);
    expect((await createClass({ cookie: asDirector })).res.status).toBe(403);
  });
});

describe('teachers see only their own classes', () => {
  it('and lose them when replaced', async () => {
    const t1 = await newTeacher();
    const t2 = await newTeacher();
    const assistant = await newTeacher();
    const { res } = await createClass({
      teacherId: t1.id,
      assistantIds: [assistant.id],
      startDay: 70,
    });
    const id = res.body.id as string;
    const sessionId = (await classDetail(id)).sessions[0].id as string;

    for (const who of [t1, assistant]) await get(`/classes/${id}`, who.cookie).expect(200);
    await get(`/classes/${id}`, t2.cookie).expect(404);
    await get(`/sessions/${sessionId}`, t2.cookie).expect(404);
    const mine = await get('/classes?pageSize=100', t1.cookie).expect(200);
    expect(mine.body.items.map((c: { id: string }) => c.id)).toContain(id);
    const none = await get('/classes?pageSize=100', t2.cookie).expect(200);
    expect(none.body.items.map((c: { id: string }) => c.id)).not.toContain(id);
    await post('/classes', t1.cookie, {}).expect(403);

    await put(`/classes/${id}/teachers`, asNorth, { teacherId: t2.id, assistantIds: [] }).expect(
      200,
    );
    await get(`/classes/${id}`, t1.cookie).expect(404);
    await get(`/sessions/${sessionId}`, t1.cookie).expect(404);
    await get(`/classes/${id}`, assistant.cookie).expect(404);
    await get(`/sessions/${sessionId}`, t2.cookie).expect(200);
    await put(`/sessions/${sessionId}/attendance`, t1.cookie, { records: [] }).expect(404);
  });

  it('can have one session covered by a substitute', async () => {
    const t1 = await newTeacher();
    const sub = await newTeacher();
    const { res } = await createClass({ teacherId: t1.id, startDay: 80 });
    const [first, second] = (await classDetail(res.body.id)).sessions;
    await patch(`/sessions/${first.id}`, asNorth, {
      startsAt: first.startsAt,
      endsAt: first.endsAt,
      roomId: first.roomId,
      teacherId: sub.id,
      reason: 'Giáo viên ốm',
      version: first.version,
    }).expect(200);
    await get(`/sessions/${first.id}`, t1.cookie).expect(404);
    await get(`/sessions/${first.id}`, sub.cookie).expect(200);
    await get(`/sessions/${second.id}`, t1.cookie).expect(200);
    await get(`/classes/${res.body.id}`, sub.cookie).expect(404); // the class itself stays closed
  });

  it('refuses a replacement who is already teaching elsewhere at that time', async () => {
    const busy = await newTeacher();
    await createClass({ teacherId: busy.id, startDay: 90 });
    const { res } = await createClass({ startDay: 90 });
    const response = await put(`/classes/${res.body.id}/teachers`, asNorth, {
      teacherId: busy.id,
      assistantIds: [],
    });
    expect([response.status, response.body.code]).toEqual([409, 'SCHEDULE_CONFLICT']);
  });
});

describe('changing and cancelling sessions', () => {
  const body = (s: Record<string, string | number>, change: object = {}) => ({
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    roomId: s.roomId,
    teacherId: s.teacherId,
    reason: 'Đổi lịch',
    version: s.version,
    ...change,
  });
  const plusHours = (iso: unknown, hours: number) =>
    new Date(Date.parse(String(iso)) + hours * 60 * 60_000).toISOString();

  it('keeps the session when it moves, and records where it was', async () => {
    const { res } = await createClass({ startDay: 100 });
    const [s] = (await classDetail(res.body.id)).sessions;
    const move = body(s, { startsAt: plusHours(s.startsAt, 2), endsAt: plusHours(s.endsAt, 2) });
    const moved = await patch(`/sessions/${s.id}`, asNorth, move).expect(200);
    expect(moved.body).toMatchObject({ id: s.id, number: s.number, startsAt: move.startsAt });
    const events = await h.prisma.auditEvent.findMany({ where: { objectId: s.id } });
    expect(events.map((e) => e.action)).toContain('session.rescheduled');
    expect(JSON.stringify(events)).toContain(s.startsAt);
    await patch(`/sessions/${s.id}`, asNorth, move).expect(409); // stale version
  });

  it('refuses a move into someone else’s slot', async () => {
    const taken = await createClass({ startDay: 110 });
    const { res } = await createClass({ startDay: 111 });
    const [s] = (await classDetail(res.body.id)).sessions;
    const [target] = (await classDetail(taken.res.body.id)).sessions;
    const response = await patch(
      `/sessions/${s.id}`,
      asNorth,
      body(s, { startsAt: target.startsAt, endsAt: target.endsAt, roomId: target.roomId }),
    );
    expect([response.status, response.body.code]).toEqual([409, 'SCHEDULE_CONFLICT']);
  });

  it('is cancelled with a reason, frees its room, and cannot then be moved', async () => {
    const first = await createClass({ startDay: 120 });
    const [s] = (await classDetail(first.res.body.id)).sessions;
    await post(`/sessions/${s.id}/cancel`, asNorth, {}).expect(400);
    await post(`/sessions/${s.id}/cancel`, asNorth, { reason: 'Nghỉ lễ' }).expect(200);
    expect(
      (await createClass({ startDay: 120, roomId: first.roomId, sessions: 1 })).res.status,
    ).toBe(201);
    await patch(`/sessions/${s.id}`, asNorth, body(s)).expect(409);
    await post(`/sessions/${s.id}/confirm`, asNorth).expect(409);
  });

  it('goes planned, confirmed, teaching, completed in order', async () => {
    const t = await newTeacher();
    const { res } = await createClass({ teacherId: t.id, startDay: 130, sessions: 1 });
    const [s] = (await classDetail(res.body.id)).sessions;
    await h.prisma.classSession.update({
      where: { id: s.id },
      data: {
        startsAt: new Date(Date.now() - 10 * 60_000),
        endsAt: new Date(Date.now() + 20 * 60_000),
      },
    });
    await post(`/sessions/${s.id}/start`, asNorth).expect(409);
    await post(`/sessions/${s.id}/confirm`, t.cookie).expect(403);
    await post(`/sessions/${s.id}/confirm`, asNorth).expect(200);
    await post(`/sessions/${s.id}/start`, t.cookie).expect(200);
    await post(`/sessions/${s.id}/complete`, t.cookie).expect(200);
    await post(`/sessions/${s.id}/cancel`, asNorth, { reason: 'x' }).expect(409);
  });

  it('is listed for a day, by room, teacher or class', async () => {
    const { res, roomId, teacherId } = await createClass({ startDay: 140, sessions: 2 });
    const detail = await classDetail(res.body.id);
    const day = detail.sessions[0].startsAt.slice(0, 10);
    const range = `from=${day}T00:00:00Z&to=${day}T23:59:59Z`;
    const by = async (query: string) =>
      (await get(`/sessions?${range}&${query}`, asNorth).expect(200)).body;
    expect((await by(`classId=${res.body.id}`)).total).toBe(1);
    expect((await by(`roomId=${roomId}`)).items[0].roomName).toEqual(expect.any(String));
    expect((await by(`teacherId=${teacherId}`)).total).toBe(1);
    await get(`/sessions?from=${day}T23:59:59Z&to=${day}T00:00:00Z`, asNorth).expect(400);
  });
});

describe('enrolments', () => {
  it('fill a class and never beyond, even when two arrive for the last seat', async () => {
    const { res } = await createClass({ capacity: 2, startDay: 150 });
    const id = res.body.id as string;
    const [a, b, c] = [await newStudent(), await newStudent(), await newStudent()];
    expect((await enroll(id, a.id)).status).toBe(201);
    const race = await Promise.all([enroll(id, b.id, asNorth), enroll(id, c.id, asNorth)]);
    expect(race.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(race.find((r) => r.status === 409)!.body.code).toBe('CLASS_FULL');
    expect((await classDetail(id)).seatsTaken).toBe(2);
    expect((await enroll(id, a.id).expect(409)).body.code).toBe('ALREADY_ENROLLED');
  });

  it('warn about age and prerequisite, and remember when the warning was set aside', async () => {
    const { res } = await createClass({ startDay: 160 });
    const id = res.body.id as string;
    const old = await newStudent(north.id, '2000-01-01');
    const warned = await enroll(id, old.id).expect(409);
    expect(warned.body).toMatchObject({ code: 'WARNINGS', details: [{ warning: 'AGE' }] });
    const done = await enroll(id, old.id, asAdmin, { overrideWarnings: true }).expect(201);
    expect(done.body.overrides).toEqual(['AGE']);

    const base = await h.prisma.course.findUniqueOrThrow({ where: { id: courseId } });
    const next = await post('/courses', asAdmin, {
      programId: base.programId,
      code: `C-${tag()}`,
      name: 'Cấp 2',
      level: 2,
      ageMin: 6,
      ageMax: 12,
      prerequisiteId: courseId,
    });
    const upper = await createClass({ courseId: next.body.id, startDay: 160 });
    const kid = await newStudent();
    const blocked = await enroll(upper.res.body.id, kid.id).expect(409);
    expect(blocked.body.details).toEqual([{ warning: 'PREREQUISITE' }]);
    const finished = await enroll(id, kid.id).expect(201);
    await post(`/enrollments/${finished.body.id}/complete`, asNorth).expect(200);
    await enroll(upper.res.body.id, kid.id).expect(201);
  });

  it('need rights over both the student and the class', async () => {
    const { res } = await createClass({ startDay: 170 });
    const northKid = await newStudent(north.id);
    const southKid = await newStudent(south.id);
    expect((await enroll(res.body.id, southKid.id, asNorth)).status).toBe(404);
    expect((await enroll(res.body.id, southKid.id, asAdmin)).status).toBe(201);
    expect((await enroll(res.body.id, northKid.id, asSouth)).status).toBe(404);
    // The class now lets its own branch read the student it teaches.
    await get(`/students/${southKid.id}`, asNorth).expect(200);
  });

  it('can be held, resumed into a free seat, dropped and moved, each with its history', async () => {
    const one = await createClass({ capacity: 1, startDay: 180 });
    const two = await createClass({ capacity: 1, startDay: 181 });
    const other = await createClass({ courseId: otherCourseId, startDay: 182 });
    const [a, b] = [await newStudent(), await newStudent()];
    const first = (await enroll(one.res.body.id, a.id).expect(201)).body.id as string;
    await post(`/enrollments/${first}/hold`, asNorth, {}).expect(400);
    await post(`/enrollments/${first}/hold`, asNorth, { reason: 'Gia đình bận' }).expect(200);
    await enroll(one.res.body.id, b.id).expect(201); // the held seat was free
    expect((await post(`/enrollments/${first}/resume`, asNorth).expect(409)).body.code).toBe(
      'CLASS_FULL',
    );

    await post(`/enrollments/${first}/transfer`, asNorth, {
      toClassId: other.res.body.id,
      reason: 'x',
    }).expect(400); // another course
    const moved = await post(`/enrollments/${first}/transfer`, asNorth, {
      toClassId: two.res.body.id,
      reason: 'Đổi ca',
    }).expect(200);
    expect(moved.body).toMatchObject({ status: 'ACTIVE' });
    await post(`/enrollments/${moved.body.id}/drop`, asNorth, { reason: 'Nghỉ học' }).expect(200);
    await post(`/enrollments/${moved.body.id}/resume`, asNorth).expect(409);

    const history = await get(`/enrollments/${first}/history`, asNorth).expect(200);
    expect(history.body.items.map((e: { action: string }) => e.action)).toEqual([
      'enrollment.created',
      'enrollment.held',
      'enrollment.transferred',
    ]);
  });

  it('holds a place at most twice per enrolment (Q04)', async () => {
    const made = await createClass({ startDay: 185 });
    const kid = await newStudent();
    const id = (await enroll(made.res.body.id, kid.id).expect(201)).body.id as string;
    for (let i = 0; i < 2; i++) {
      await post(`/enrollments/${id}/hold`, asNorth, { reason: 'Gia đình bận' }).expect(200);
      await post(`/enrollments/${id}/resume`, asNorth).expect(200);
    }
    const third = await post(`/enrollments/${id}/hold`, asNorth, { reason: 'Lần ba' });
    expect([third.status, third.body.code]).toEqual([409, 'HOLD_LIMIT']);
  });
});

describe('makeup', () => {
  it('books a student into another class of the same course, linked to the missed session', async () => {
    const own = await createClass({ startDay: 190 });
    const other = await createClass({ startDay: 191 });
    const stranger = await createClass({ courseId: otherCourseId, startDay: 192 });
    const kid = await newStudent();
    await enroll(own.res.body.id, kid.id).expect(201);
    const [missed] = (await classDetail(own.res.body.id)).sessions;
    const [target] = (await classDetail(other.res.body.id)).sessions;
    const [wrong] = (await classDetail(stranger.res.body.id)).sessions;

    const book = (sessionId: string) =>
      post(`/sessions/${sessionId}/makeup`, asNorth, {
        studentId: kid.id,
        missedSessionId: missed.id,
      });
    await book(wrong.id).expect(400); // another course
    await book(missed.id).expect(400); // the same class is not a makeup
    await book(target.id).expect(200);
    await book(target.id).expect(409); // once
    const roster = await get(`/sessions/${target.id}`, asNorth).expect(200);
    expect(roster.body.roster).toEqual([
      expect.objectContaining({ studentId: kid.id, kind: 'MAKEUP', status: 'EXPECTED' }),
    ]);
  });
});

describe('attendance', () => {
  /** A class with one session that started `hoursAgo` hours ago; the teacher is signed in. */
  async function started(hoursAgo: number, students = 2) {
    const t = await newTeacher();
    const local = new Date(Date.now() - hoursAgo * 60 * 60_000 + 7 * 60 * 60_000);
    const hour = local.getUTCHours();
    const pad = (n: number) => String(n).padStart(2, '0');
    const res = await post('/classes', asAdmin, {
      branchId: north.id,
      courseId,
      code: `L-${tag()}`,
      name: 'Lớp điểm danh',
      capacity: 10,
      teacherId: t.id,
      startDate: local.toISOString().slice(0, 10),
      sessions: 1,
      // Always one hour long and inside a single day.
      rules: [
        {
          weekday: local.getUTCDay() || 7,
          start: `${pad(Math.min(hour, 22))}:00`,
          end: `${pad(Math.min(hour, 22) + 1)}:00`,
          roomId: await newRoom(),
        },
      ],
    });
    expect(res.status).toBe(201);
    const kids = [];
    for (let i = 0; i < students; i++) {
      const kid = await newStudent();
      await enroll(res.body.id, kid.id).expect(201);
      kids.push(kid);
    }
    const [session] = (await classDetail(res.body.id)).sessions;
    return { t, kids, sessionId: session.id as string, classId: res.body.id as string };
  }
  const mark = (id: string, cookie: string, records: object[]) =>
    put(`/sessions/${id}/attendance`, cookie, { records });

  it('is taken once per student, from the class roster', async () => {
    const { t, kids, sessionId } = await started(2);
    const roster = await get(`/sessions/${sessionId}`, t.cookie).expect(200);
    expect(roster.body.roster.map((r: { studentId: string }) => r.studentId).sort()).toEqual(
      kids.map((k) => k.id).sort(),
    );
    const records = kids.map((k) => ({ studentId: k.id, status: 'PRESENT' }));
    await mark(sessionId, t.cookie, records).expect(200);
    await mark(sessionId, t.cookie, records).expect(200); // the same again changes nothing
    await Promise.all([mark(sessionId, t.cookie, records), mark(sessionId, t.cookie, records)]);
    expect(await h.prisma.attendance.count({ where: { sessionId } })).toBe(2);
  });

  it('refuses students who are not in the class, and cancelled or distant sessions', async () => {
    const { t, sessionId, classId } = await started(2);
    const stranger = await newStudent();
    const notIn = await mark(sessionId, t.cookie, [{ studentId: stranger.id, status: 'PRESENT' }]);
    expect([notIn.status, notIn.body.code]).toEqual([400, 'NOT_ENROLLED']);

    const future = await createClass({ startDay: 200 });
    const [later] = (await classDetail(future.res.body.id)).sessions;
    const kid = await newStudent();
    await enroll(future.res.body.id, kid.id).expect(201);
    const teacher = await h.prisma.user.findUniqueOrThrow({ where: { id: future.teacherId } });
    const early = await mark(later.id, await signIn(h, teacher.email!), [
      { studentId: kid.id, status: 'PRESENT' },
    ]);
    expect([early.status, early.body.code]).toEqual([409, 'TOO_EARLY']);

    await post(`/sessions/${sessionId}/cancel`, asNorth, { reason: 'Nghỉ' }).expect(200);
    const enrolled = await h.prisma.enrollment.findFirstOrThrow({ where: { classId } });
    const cancelled = await mark(sessionId, t.cookie, [
      { studentId: enrolled.studentId, status: 'PRESENT' },
    ]);
    expect([cancelled.status, cancelled.body.code]).toEqual([409, 'SESSION_CANCELLED']);
  });

  it('keeps a session with attendance from being cancelled', async () => {
    const { t, kids, sessionId } = await started(2, 1);
    await mark(sessionId, t.cookie, [{ studentId: kids[0]!.id, status: 'PRESENT' }]).expect(200);
    const res = await post(`/sessions/${sessionId}/cancel`, asNorth, { reason: 'x' }).expect(409);
    expect(res.body.code).toBe('HAS_ATTENDANCE');
  });

  it('needs a reason to change a recorded status, and keeps every version', async () => {
    const { t, kids, sessionId } = await started(2, 1);
    const kid = kids[0]!.id;
    await mark(sessionId, t.cookie, [{ studentId: kid, status: 'ABSENT_UNEXCUSED' }]).expect(200);
    const refused = await mark(sessionId, t.cookie, [{ studentId: kid, status: 'LATE' }]);
    expect([refused.status, refused.body.code]).toEqual([400, 'REASON_REQUIRED']);
    await mark(sessionId, t.cookie, [
      { studentId: kid, status: 'LATE', reason: 'Phụ huynh báo kẹt xe' },
    ]).expect(200);
    const roster = await get(`/sessions/${sessionId}`, t.cookie).expect(200);
    const row = roster.body.roster[0];
    expect(row.status).toBe('LATE');
    expect(row.history.map((c: { to: string }) => c.to)).toEqual(['ABSENT_UNEXCUSED', 'LATE']);
    expect(row.history[1].reason).toBe('Phụ huynh báo kẹt xe');
    const events = await h.prisma.auditEvent.findMany({ where: { objectId: sessionId } });
    expect(JSON.stringify(events)).not.toContain('kẹt xe');
  });

  it('can be corrected by the teacher until the end of the next day, then by academic staff only', async () => {
    const recent = await started(30); // yesterday: still open
    await mark(recent.sessionId, recent.t.cookie, [
      { studentId: recent.kids[0]!.id, status: 'PRESENT' },
    ]).expect(200);

    const old = await started(24 * 4);
    const record = { studentId: old.kids[0]!.id, status: 'PRESENT' };
    const closed = await mark(old.sessionId, old.t.cookie, [record]);
    expect([closed.status, closed.body.code]).toEqual([403, 'WINDOW_CLOSED']);
    await mark(old.sessionId, asNorth, [record]).expect(200);
    await mark(old.sessionId, old.t.cookie, [{ ...record, status: 'LATE', reason: 'x' }]).expect(
      403,
    );
    await mark(old.sessionId, asNorth, [{ ...record, status: 'LATE', reason: 'Sửa muộn' }]).expect(
      200,
    );
    await mark(old.sessionId, asSouth, [record]).expect(404);
  });

  it('lets a teacher start late until the end of the next day (B1)', async () => {
    const recent = await started(30);
    await post(`/sessions/${recent.sessionId}/confirm`, asNorth).expect(200);
    await post(`/sessions/${recent.sessionId}/start`, recent.t.cookie).expect(200);

    const old = await started(24 * 4);
    await post(`/sessions/${old.sessionId}/confirm`, asNorth).expect(200);
    const late = await post(`/sessions/${old.sessionId}/start`, old.t.cookie);
    expect([late.status, late.body.code]).toEqual([409, 'TOO_LATE']);
  });

  it('lets the academic office close a past session nobody started, once attendance is taken (B1)', async () => {
    const old = await started(24 * 4);
    const early = await post(`/sessions/${old.sessionId}/complete`, asNorth);
    expect([early.status, early.body.code]).toEqual([409, 'NO_ATTENDANCE']);
    await mark(old.sessionId, asNorth, [{ studentId: old.kids[0]!.id, status: 'PRESENT' }]).expect(
      200,
    );
    const teacher = await post(`/sessions/${old.sessionId}/complete`, old.t.cookie);
    expect([teacher.status, teacher.body.code]).toEqual([409, 'INVALID_STATE']);
    await post(`/sessions/${old.sessionId}/complete`, asSouth).expect(404);
    const done = await post(`/sessions/${old.sessionId}/complete`, asNorth).expect(200);
    expect(done.body.status).toBe('COMPLETED');
    const audit = await h.prisma.auditEvent.findFirst({
      where: { objectId: old.sessionId, action: 'session.completed' },
    });
    expect(audit?.data).toMatchObject({ late: true, from: 'PLANNED' });
  });

  it('is open to the assistant and closed to other teachers', async () => {
    const assistant = await newTeacher();
    const t = await newTeacher();
    const { res } = await createClass({
      teacherId: t.id,
      assistantIds: [assistant.id],
      startDay: 0,
    });
    const other = await newTeacher();
    const [s] = (await classDetail(res.body.id)).sessions;
    await get(`/sessions/${s.id}`, assistant.cookie).expect(200);
    await mark(s.id, other.cookie, []).expect(404);
  });
});

describe('parent schedule', () => {
  it('shows a child the sessions of their classes, including cancelled ones, and nobody else’s', async () => {
    const { res } = await createClass({ startDay: 210, sessions: 2 });
    const kid = await newStudent();
    const other = await newStudent();
    await enroll(res.body.id, kid.id).expect(201);
    const [first] = (await classDetail(res.body.id)).sessions;
    await post(`/sessions/${first.id}/cancel`, asNorth, { reason: 'Nghỉ lễ' }).expect(200);

    const link = await post(`/students/${kid.id}/guardians`, asAdmin, {
      name: 'Phụ huynh giả lập',
      phone: `+849${randomInt(10_000_000, 99_999_999)}`,
      relationship: 'MOTHER',
    }).expect(201);
    const guardian = link.body.guardians[0];
    await post(`/guardian-links/${guardian.linkId}/verify`, asAdmin).expect(200);
    const account = await post(`/guardians/${guardian.guardianId}/account`, asAdmin).expect(200);
    const login = await call(h, 'post', '/auth/login').send({
      identifier: guardian.phone,
      password: account.body.temporaryPassword,
    });
    const changed = await post(
      '/auth/password',
      String(login.headers['set-cookie']).split(';')[0]!,
      {
        currentPassword: account.body.temporaryPassword,
        newPassword: 'parent-password-123',
      },
    ).expect(200);
    const parent = String(changed.headers['set-cookie']).split(';')[0]!;

    const range = 'from=2020-01-01T00:00:00Z&to=2099-01-01T00:00:00Z';
    const mine = await get(`/me/children/${kid.id}/schedule?${range}`, parent).expect(200);
    expect(mine.body.items.map((s: { status: string }) => s.status)).toEqual([
      'CANCELLED',
      'PLANNED',
    ]);
    await get(`/me/children/${other.id}/schedule?${range}`, parent).expect(404);
    await get(`/me/student/schedule?${range}`, parent).expect(403);
  });
});

describe('staff for a class', () => {
  it('lists the teachers and assistants of one branch to those who run it', async () => {
    const teacher = await newTeacher();
    const assistant = await createUser(h, {
      grants: [{ role: 'TEACHING_ASSISTANT', branchId: north.id }],
    });
    const away = await newTeacher(south.id);
    const res = await get(`/class-staff?branchId=${north.id}`, asNorth).expect(200);
    const ids = res.body.items.map((p: { id: string }) => p.id);
    expect(ids).toEqual(expect.arrayContaining([teacher.id, assistant.id]));
    expect(ids).not.toContain(away.id);
    expect(res.body.items.find((p: { id: string }) => p.id === assistant.id).role).toBe(
      'TEACHING_ASSISTANT',
    );
    await get(`/class-staff?branchId=${south.id}`, asNorth).expect(404);
    await get(`/class-staff?branchId=${north.id}`, teacher.cookie).expect(403);
  });
});

describe('review hardening', () => {
  /** A class whose first session started 10 minutes ago and ends in 20 minutes. */
  async function runningClass(extra: ClassOptions = {}) {
    const made = await createClass({ startDay: 5, sessions: 1, ...extra });
    const [s] = (await classDetail(made.res.body.id)).sessions;
    await h.prisma.classSession.update({
      where: { id: s.id },
      data: {
        startsAt: new Date(Date.now() - 10 * 60_000),
        endsAt: new Date(Date.now() + 20 * 60_000),
      },
    });
    return { ...made, classId: made.res.body.id as string, sessionId: s.id as string };
  }

  it('lets a teacher start a session only around its time', async () => {
    const t = await newTeacher();
    const { res } = await createClass({ teacherId: t.id, startDay: 140, sessions: 1 });
    const [far] = (await classDetail(res.body.id)).sessions;
    await post(`/sessions/${far.id}/confirm`, asNorth).expect(200);
    const early = await post(`/sessions/${far.id}/start`, t.cookie);
    expect([early.status, early.body.code]).toEqual([409, 'TOO_EARLY']);

    const now = await runningClass({ teacherId: t.id });
    await post(`/sessions/${now.sessionId}/confirm`, asNorth).expect(200);
    await post(`/sessions/${now.sessionId}/start`, t.cookie).expect(200);
    await post(`/sessions/${now.sessionId}/complete`, t.cookie).expect(200);
  });

  it('hands a session already started early to the new teacher', async () => {
    const [t1, t2] = [await newTeacher(), await newTeacher()];
    const { res } = await createClass({ teacherId: t1.id, startDay: 150, sessions: 1 });
    const [s] = (await classDetail(res.body.id)).sessions;
    await h.prisma.classSession.update({ where: { id: s.id }, data: { status: 'TEACHING' } });
    await put(`/classes/${res.body.id}/teachers`, asNorth, {
      teacherId: t2.id,
      assistantIds: [],
    }).expect(200);
    await get(`/sessions/${s.id}`, t1.cookie).expect(404);
    await get(`/sessions/${s.id}`, t2.cookie).expect(200);
  });

  it('ends a teacher’s access when their grant moves to another branch', async () => {
    const t = await newTeacher();
    const { res } = await createClass({ teacherId: t.id, startDay: 160, sessions: 1 });
    const [s] = (await classDetail(res.body.id)).sessions;
    await get(`/classes/${res.body.id}`, t.cookie).expect(200);
    await h.prisma.roleGrant.deleteMany({ where: { userId: t.id } });
    await h.prisma.roleGrant.create({
      data: { userId: t.id, role: 'TEACHER', branchId: south.id },
    });
    await get(`/classes/${res.body.id}`, t.cookie).expect(404);
    await get(`/sessions/${s.id}`, t.cookie).expect(404);
    expect((await get('/classes?pageSize=100', t.cookie)).body.items).toEqual([]);
  });

  it('does not let a manager who teaches elsewhere record or start here', async () => {
    const both = await createUser(h, {
      grants: [
        { role: 'BRANCH_MANAGER', branchId: north.id },
        { role: 'TEACHER', branchId: south.id },
      ],
    });
    const cookie = await signIn(h, both.email);
    const old = await createClass({ startDay: -4, sessions: 1 });
    const [s] = (await classDetail(old.res.body.id)).sessions;
    const kid = await newStudent();
    await enroll(old.res.body.id, kid.id).expect(201);
    await get(`/sessions/${s.id}`, cookie).expect(200);
    await put(`/sessions/${s.id}/attendance`, cookie, {
      records: [{ studentId: kid.id, status: 'PRESENT' }],
    }).expect(403);
    await post(`/sessions/${s.id}/start`, cookie).expect(403);
    const sheet = await get(`/sessions/${s.id}`, cookie).expect(200);
    expect(sheet.body.canRecord).toBe(false);
  });

  it('shows a teacher only the active students, without reasons or overridden warnings', async () => {
    const t = await newTeacher();
    const { res } = await createClass({ teacherId: t.id, startDay: 170 });
    const [active, held, dropped] = [await newStudent(), await newStudent(), await newStudent()];
    await enroll(res.body.id, active.id).expect(201);
    const h1 = (await enroll(res.body.id, held.id).expect(201)).body.id;
    const d1 = (await enroll(res.body.id, dropped.id).expect(201)).body.id;
    await post(`/enrollments/${h1}/hold`, asNorth, { reason: 'Việc riêng của gia đình' });
    await post(`/enrollments/${d1}/drop`, asNorth, { reason: 'Chuyển nhà' });

    const own = await classDetail(res.body.id, t.cookie);
    expect(own.enrollments.map((e: { studentId: string }) => e.studentId)).toEqual([active.id]);
    expect(JSON.stringify(own)).not.toMatch(/Việc riêng|Chuyển nhà/);
    expect(own.enrollments[0]).toMatchObject({ reason: null, overrides: [] });
    const office = await classDetail(res.body.id, asNorth);
    expect(office.enrollments).toHaveLength(3);
  });

  it('does not reveal a guardian phone of a student from another branch', async () => {
    const { res } = await createClass({ startDay: 180 });
    const kid = await newStudent(south.id);
    await post(`/students/${kid.id}/guardians`, asAdmin, {
      name: 'Phụ huynh',
      phone: `+849${randomInt(10_000_000, 99_999_999)}`,
      relationship: 'MOTHER',
    }).expect(201);
    await enroll(res.body.id, kid.id).expect(201);
    const seen = await get(`/students/${kid.id}`, asNorth).expect(200);
    expect(seen.body.guardians[0]).toMatchObject({ phone: '', name: '', email: null });
    const owner = await get(`/students/${kid.id}`, asSouth).expect(200);
    expect(owner.body.guardians[0].phone).toMatch(/^\+84/);
  });

  it('moves a student to only one class when two transfers race', async () => {
    const from = await createClass({ startDay: 190 });
    const [a, b] = [await createClass({ startDay: 191 }), await createClass({ startDay: 192 })];
    const kid = await newStudent();
    const e = (await enroll(from.res.body.id, kid.id).expect(201)).body.id;
    const go = (to: string) =>
      post(`/enrollments/${e}/transfer`, asNorth, { toClassId: to, reason: 'Đổi ca' });
    const results = await Promise.all([go(a.res.body.id), go(b.res.body.id)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const live = await h.prisma.enrollment.count({
      where: { studentId: kid.id, status: 'ACTIVE' },
    });
    expect(live).toBe(1);
  });

  it('answers 404 for a class or session in another branch, not a hint about it', async () => {
    const mine = await createClass({ startDay: 200 });
    const theirs = await createClass({ branchId: south.id, startDay: 201 });
    const kid = await newStudent();
    const e = (await enroll(mine.res.body.id, kid.id).expect(201)).body.id;
    await post(`/enrollments/${e}/transfer`, asNorth, {
      toClassId: theirs.res.body.id,
      reason: 'x',
    }).expect(404);
    const [target] = (await classDetail(mine.res.body.id)).sessions;
    const [foreign] = (await classDetail(theirs.res.body.id)).sessions;
    await post(`/sessions/${target.id}/makeup`, asNorth, {
      studentId: kid.id,
      missedSessionId: foreign.id,
    }).expect(404);
  });

  it('books a makeup once even when two requests arrive together', async () => {
    const own = await createClass({ startDay: 210 });
    const other = await createClass({ startDay: 211 });
    const kid = await newStudent();
    await enroll(own.res.body.id, kid.id).expect(201);
    const [missed] = (await classDetail(own.res.body.id)).sessions;
    const [target] = (await classDetail(other.res.body.id)).sessions;
    const book = () =>
      post(`/sessions/${target.id}/makeup`, asNorth, {
        studentId: kid.id,
        missedSessionId: missed.id,
      });
    const results = await Promise.all([book(), book()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('keeps a substitute set at the same time as a teacher change', async () => {
    const [t1, t2, sub] = [await newTeacher(), await newTeacher(), await newTeacher()];
    const { res } = await createClass({ teacherId: t1.id, startDay: 220, sessions: 2 });
    const [first, second] = (await classDetail(res.body.id)).sessions;
    await patch(`/sessions/${first.id}`, asNorth, {
      startsAt: first.startsAt,
      endsAt: first.endsAt,
      roomId: first.roomId,
      teacherId: sub.id,
      reason: 'Dạy thay',
      version: first.version,
    }).expect(200);
    await put(`/classes/${res.body.id}/teachers`, asNorth, {
      teacherId: t2.id,
      assistantIds: [],
    }).expect(200);
    await get(`/sessions/${first.id}`, sub.cookie).expect(200); // the substitute stays
    await get(`/sessions/${second.id}`, t2.cookie).expect(200);
  });
});
