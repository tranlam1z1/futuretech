import { randomInt, randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asAcademic: string;
let asSouthAcademic: string;
let asTeacher: string;
let asOtherTeacher: string;
let teacherId: string;
let courseId: string;
let classId: string;

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const phone = () => `09${randomInt(10_000_000, 99_999_999)}`;
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);

const HEADER =
  'ma_ngoai,ho_ten,ngay_sinh,truong,khoi_lop,ten_phu_huynh,sdt_phu_huynh,email_phu_huynh,quan_he';
const line = (id: string, name: string, extra = '2015-03-15,Trường A,3,,,,') =>
  `${id},${name},${extra}`;
const file = (...lines: string[]) => [HEADER, ...lines].join('\n');
const run = (
  source: string,
  text: string,
  commit: boolean,
  branchId = north.id,
  cookie = asAdmin,
) => post('/imports/students', cookie, { source, branchId, text, commit });
const students = (source: string) =>
  h.prisma.externalId.count({ where: { source, kind: 'student' } });

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `I-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true }));
  const academic = async (branchId: string) =>
    signIn(h, (await createUser(h, { grants: [{ role: 'ACADEMIC', branchId }] })).email);
  asAcademic = await academic(north.id);
  asSouthAcademic = await academic(south.id);
  const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
  teacherId = teacher.id;
  asTeacher = await signIn(h, teacher.email);
  asOtherTeacher = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] })).email,
  );
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'R',
  });
  courseId = (
    await post('/courses', asAdmin, {
      programId: program.body.id,
      code: `C-${tag()}`,
      name: 'Cấp 1',
      level: 1,
      ageMin: 6,
      ageMax: 12,
    }).expect(201)
  ).body.id;
  await call(h, 'put', `/courses/${courseId}/teachers`, asAdmin).send({ userIds: [teacherId] });
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('import students', () => {
  it('dry run reports each row and writes no student', async () => {
    const source = `dry-${tag()}`;
    const text = file(line('A1', 'An'), line('A2', 'Bình'), 'A3,,2015-01-01,,,,,,');
    const res = await run(source, text, false).expect(200);
    expect(res.body).toMatchObject({ committed: false, rows: 3, created: 2, errors: 1 });
    expect(res.body.items[2]).toMatchObject({ line: 4, status: 'ERROR' });
    expect(await students(source)).toBe(0);
    const job = await h.prisma.importJob.findUniqueOrThrow({ where: { id: res.body.jobId } });
    expect(job.mode).toBe('DRY_RUN');
  });

  it('commit creates students and an unverified guardian link, and audits it', async () => {
    const source = `ok-${tag()}`;
    const p = phone();
    const text = file(
      line('B1', 'Chi', `2015-03-15,,,Mẹ Chi,${p},me@example.test,me`),
      line('B2', 'Dũng'),
    );
    const res = await run(source, text, true).expect(200);
    expect(res.body).toMatchObject({ committed: true, created: 2, existing: 0, errors: 0 });
    const mapped = await h.prisma.externalId.findFirstOrThrow({
      where: { source, externalId: 'B1' },
    });
    const link = await h.prisma.guardianLink.findFirstOrThrow({
      where: { studentId: mapped.entityId },
      include: { guardian: true },
    });
    expect(link).toMatchObject({ relationship: 'MOTHER', verifiedAt: null });
    expect(link.guardian.phone).toBe(`+84${p.slice(1)}`);
    expect(
      await h.prisma.auditEvent.count({
        where: { action: 'import.students', objectId: res.body.jobId },
      }),
    ).toBe(1);
  });

  it('running the same file again adds nothing', async () => {
    const source = `again-${tag()}`;
    const text = file(line('C1', 'Em'), line('C2', 'Phúc'));
    await run(source, text, true).expect(200);
    const before = await h.prisma.student.count();
    const second = await run(source, text, true).expect(200);
    expect(second.body).toMatchObject({ created: 0, existing: 2 });
    expect(await h.prisma.student.count()).toBe(before);
  });

  it('two commits at once create each student once', async () => {
    const source = `race-${tag()}`;
    const text = file(line('D1', 'Giang'), line('D2', 'Hà'));
    const [a, b] = await Promise.all([run(source, text, true), run(source, text, true)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await students(source)).toBe(2);
    expect(a.body.created + b.body.created).toBe(2);
  });

  it('writes nothing when any row is wrong', async () => {
    const source = `bad-${tag()}`;
    const text = file(
      line('E1', 'Hạnh'),
      line('E1', 'Trùng mã'),
      line('E3', 'Khoa', 'khong-phai-ngay'),
    );
    const res = await run(source, text, true).expect(200);
    expect(res.body).toMatchObject({ committed: false, jobId: null, errors: 2 });
    expect(await students(source)).toBe(0);
    expect(await h.prisma.importJob.count({ where: { source } })).toBe(0);
  });

  it('refuses a phone that belongs to a parent with another name, reuses the same name', async () => {
    const p = phone();
    const source = `fam-${tag()}`;
    await run(source, file(line('F1', 'Lan', `2015-03-15,,,Cô Mai,${p},,me`)), true).expect(200);
    const clash = await run(
      `${source}-2`,
      file(line('G1', 'Minh', `2015-03-15,,,Người khác,${p},,cha`)),
      true,
    ).expect(200);
    expect(clash.body.items[0].message).toContain('GUARDIAN_EXISTS');
    const sibling = await run(
      `${source}-2`,
      file(line('G2', 'Nam', `2016-03-15,,,cô mai,${p},,me`)),
      true,
    ).expect(200);
    expect(sibling.body.committed).toBe(true);
    expect(await h.prisma.guardian.count({ where: { phone: `+84${p.slice(1)}` } })).toBe(1);
  });

  it('warns about a student with the same name and birth date', async () => {
    const name = `Trùng ${tag()}`;
    await run(`tw-${tag()}`, file(line('T1', name)), true).expect(200);
    const res = await run(`tw-${tag()}`, file(line('T2', name)), false).expect(200);
    expect(res.body.items[0]).toMatchObject({ status: 'CREATE' });
    expect(res.body.items[0].warning).toBeDefined();
  });

  it('rejects a file with missing columns or no rows', async () => {
    await run('x1', 'ho_ten\nAn', false).expect(400);
    await run('x2', HEADER, false).expect(400);
  });

  it('is for administrators with a reachable branch only', async () => {
    await run('p1', file(line('P1', 'An')), false, north.id, asAcademic).expect(403);
    await run('p1', file(line('P1', 'An')), false, north.id, asTeacher).expect(403);
    await run('p1', file(line('P1', 'An')), false, randomUUID()).expect(400);
    await get('/imports', asAcademic).expect(403);
    const jobs = await get('/imports', asAdmin).expect(200);
    expect(jobs.body.items.length).toBeGreaterThan(0);
  });
});

describe('export students', () => {
  it('writes the import columns, neutralises formulas and audits the export', async () => {
    const source = `ex-${tag()}`;
    const p = phone();
    await run(
      source,
      file(line('X1', '=HYPERLINK("x")', `2015-03-15,,,Mẹ X,${p},,me`)),
      true,
    ).expect(200);
    const res = await get(`/exports/students?branchId=${north.id}`, asAdmin).expect(200);
    expect(res.body.csv.startsWith(`${String.fromCharCode(0xfeff)}${HEADER}`)).toBe(true);
    expect(res.body.csv).toContain(`'=HYPERLINK`);
    expect(res.body.csv).not.toMatch(/(^|,)=HYPERLINK/m);
    expect(res.body.csv).toContain(`+84${p.slice(1)}`);
    expect(
      await h.prisma.auditEvent.count({ where: { action: 'export.students' } }),
    ).toBeGreaterThan(0);
    await get('/exports/students', asSouthAcademic).expect(403);
  });
});

describe('progress report', () => {
  let kidA: string;
  let kidB: string;

  beforeAll(async () => {
    const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
      201,
    );
    const first = new Date(Date.now() + 500 * DAY + 7 * 3_600_000);
    classId = (
      await post('/classes', asAdmin, {
        branchId: north.id,
        courseId,
        code: `R-${tag()}`.toUpperCase(),
        name: 'Lớp báo cáo',
        capacity: 10,
        teacherId,
        assistantIds: [],
        startDate: first.toISOString().slice(0, 10),
        sessions: 2,
        rules: [
          { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
        ],
      }).expect(201)
    ).body.id;
    const enrol = async () => {
      const s = (
        await post('/students', asAdmin, {
          name: `HV ${tag()}`,
          birthDate: '2016-05-20',
          branchId: north.id,
        }).expect(201)
      ).body.id as string;
      const e = (
        await post(`/classes/${classId}/enrollments`, asAdmin, { studentId: s }).expect(201)
      ).body;
      return { s, e: (e.id ?? e.enrollmentId) as string };
    };
    const [a, b] = [await enrol(), await enrol()];
    kidA = a.s;
    kidB = b.s;
    const session = await h.prisma.classSession.findFirstOrThrow({
      where: { classId },
      orderBy: { number: 'asc' },
    });
    await h.prisma.classSession.update({
      where: { id: session.id },
      data: { status: 'COMPLETED' },
    });
    const recordedBy = teacherId;
    await h.prisma.attendance.createMany({
      data: [
        { sessionId: session.id, studentId: a.s, enrollmentId: a.e, status: 'PRESENT', recordedBy },
        {
          sessionId: session.id,
          studentId: b.s,
          enrollmentId: b.e,
          status: 'ABSENT_UNEXCUSED',
          recordedBy,
        },
      ],
    });
    const assignment = await h.prisma.assignment.create({
      data: {
        classId,
        kind: 'PROJECT',
        title: 'Dự án',
        status: 'PUBLISHED',
        publishedAt: new Date(),
        maxScore: 10,
        createdBy: teacherId,
        rubric: [{ name: 'Tổng', max: 10 }],
      },
    });
    await h.prisma.submission.create({
      data: {
        assignmentId: assignment.id,
        enrollmentId: a.e,
        attempt: 1,
        status: 'GRADED',
        score: 8,
        submittedAt: new Date(),
        publishedAt: new Date(),
      },
    });
  });

  it('shows rates per class and per student', async () => {
    const list = await get(`/reports/progress?branchId=${north.id}`, asAcademic).expect(200);
    const row = list.body.items.find((c: { classId: string }) => c.classId === classId);
    expect(row).toMatchObject({
      students: 2,
      sessionsHeld: 1,
      assignments: 1,
      attendanceRate: 50,
      completionRate: 50,
      averageScore: 80,
    });
    const detail = await get(`/classes/${classId}/progress`, asAcademic).expect(200);
    const a = detail.body.students.find((s: { studentId: string }) => s.studentId === kidA);
    const b = detail.body.students.find((s: { studentId: string }) => s.studentId === kidB);
    expect(a).toMatchObject({ attendanceRate: 100, completed: 1, averageScore: 80 });
    expect(b).toMatchObject({ attendanceRate: 0, completed: 0, averageScore: null });
  });

  it('does not count an unpublished score', async () => {
    const sub = await h.prisma.submission.findFirstOrThrow({
      where: { enrollment: { classId, studentId: kidA } },
    });
    await h.prisma.submission.update({ where: { id: sub.id }, data: { publishedAt: null } });
    const detail = await get(`/classes/${classId}/progress`, asAcademic).expect(200);
    expect(
      detail.body.students.find((s: { studentId: string }) => s.studentId === kidA).averageScore,
    ).toBeNull();
    await h.prisma.submission.update({ where: { id: sub.id }, data: { publishedAt: new Date() } });
  });

  it('keeps other branches and unrelated teachers out', async () => {
    await get(`/classes/${classId}/progress`, asSouthAcademic).expect(404);
    await get(`/classes/${classId}/progress`, asOtherTeacher).expect(404);
    await get(`/classes/${classId}/progress`, asTeacher).expect(200);
    const south = await get('/reports/progress', asSouthAcademic).expect(200);
    expect(south.body.items.some((c: { classId: string }) => c.classId === classId)).toBe(false);
  });
});
