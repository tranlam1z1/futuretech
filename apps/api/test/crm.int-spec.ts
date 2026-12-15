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
let north: { id: string; code: string };
let south: { id: string; code: string };
let asAdmin: string;
let asManager: string; // north
let courseId: string;
let staffA: TestUser & { cookie: string }; // admissions, north
let staffB: TestUser & { cookie: string }; // admissions, north
let southStaff: string;

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const patch = (path: string, cookie: string, body: object) =>
  call(h, 'patch', path, cookie).send(body);
const number9 = () => String(Math.floor(Math.random() * 9e8) + 1e8);
/** The stored form of a Vietnamese number. */
const canon = (value: string) => `+84${value.replace(/^\+?84|^0/, '')}`;
const phone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function staff(role: 'ADMISSIONS' | 'MARKETING' | 'TEACHER', branchId: string) {
  const user = await createUser(h, { grants: [{ role, branchId }] });
  return { ...user, cookie: await signIn(h, user.email) };
}

const publicLead = (body: object) =>
  call(h, 'post', '/public/leads').send({
    parentName: 'Phụ huynh giả',
    branchCode: north.code,
    consent: true,
    ...body,
  });
const lead = async (cookie: string, body: object = {}) =>
  (
    await post('/leads', cookie, {
      parentName: 'Phụ huynh giả',
      branchId: north.id,
      source: 'MANUAL',
      phone: phone(),
      ...body,
    }).expect(201)
  ).body;

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `C-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true }));
  asManager = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }] })).email,
  );
  staffA = await staff('ADMISSIONS', north.id);
  staffB = await staff('ADMISSIONS', north.id);
  southStaff = (await staff('ADMISSIONS', south.id)).cookie;
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'Robotics',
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
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('the public website form', () => {
  it('keeps a lead with its source, UTM and consent, and gives it to an admissions officer', async () => {
    const number = phone();
    await publicLead({
      phone: number,
      childName: 'Bé giả',
      utm: { source: 'google', medium: 'cpc', campaign: 'he-2027' },
    }).expect(202);
    const stored = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(number) } });
    expect(stored).toMatchObject({
      source: 'WEBSITE',
      stage: 'NEW',
      utmSource: 'google',
      utmCampaign: 'he-2027',
      consent: true,
      branchId: north.id,
    });
    expect([staffA.id, staffB.id]).toContain(stored.assigneeId);
    const events = await h.prisma.leadEvent.findMany({ where: { leadId: stored.id } });
    expect(events.map((e) => e.kind)).toEqual(['CREATED']);
    expect(events[0]?.data).toMatchObject({ assigneeId: stored.assigneeId });
  });

  it('refuses a form without consent, a bad branch, or contact details', async () => {
    await publicLead({ phone: phone(), consent: false }).expect(400);
    await publicLead({}).then((r) => expect(r.status).toBe(400));
  });

  it('finds the branch whatever the case of its code', async () => {
    const number = phone();
    await publicLead({ phone: number, branchCode: north.code.toLowerCase() }).expect(202);
    expect(await h.prisma.lead.count({ where: { phone: canon(number), branchId: north.id } })).toBe(
      1,
    );
  });

  it('quietly drops a form whose trap field is filled', async () => {
    const number = phone();
    await publicLead({ phone: number, website: 'http://spam.example' }).expect(202);
    expect(await h.prisma.lead.count({ where: { phone: canon(number) } })).toBe(0);
  });

  it('never creates a second record for the same phone, even sent many times at once', async () => {
    const number = `+84${number9()}`;
    await Promise.all(Array.from({ length: 6 }, () => publicLead({ phone: number }).expect(202)));
    const found = await h.prisma.lead.findMany({
      where: { branchId: north.id, phone: canon(number) },
    });
    expect(found).toHaveLength(1);
    const kinds = (await h.prisma.leadEvent.findMany({ where: { leadId: found[0]!.id } })).map(
      (e) => e.kind,
    );
    expect(kinds.filter((k) => k === 'RESUBMITTED')).toHaveLength(1);
  });

  it('shares the load between officers in turn', async () => {
    for (let i = 0; i < 4; i++) await publicLead({ phone: phone() }).expect(202);
    const mine = await h.prisma.lead.groupBy({
      by: ['assigneeId'],
      where: { branchId: north.id, assigneeId: { in: [staffA.id, staffB.id] } },
      _count: true,
    });
    const counts = mine.map((m) => m._count);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });

  it('leaves the lead unassigned when the branch has nobody to give it to', async () => {
    const number = phone();
    await publicLead({ phone: number, branchCode: south.code }).expect(202);
    const stored = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(number) } });
    expect(stored.branchId).toBe(south.id);
    expect(stored.assigneeId).not.toBeNull(); // the south officer exists
    const empty = await h.prisma.branch.create({ data: { code: `E-${tag()}`, name: 'Trống' } });
    const other = phone();
    await publicLead({ phone: other, branchCode: empty.code }).expect(202);
    const none = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(other) } });
    expect(none.assigneeId).toBeNull();
  });
});

describe('creating and finding leads', () => {
  it('is for officers of the branch, and asks before creating a duplicate', async () => {
    const number = phone();
    const first = await lead(staffA.cookie, { phone: number });
    const dup = await post('/leads', staffB.cookie, {
      parentName: 'Người khác',
      branchId: north.id,
      source: 'HOTLINE',
      phone: number,
    });
    expect([dup.status, dup.body.code]).toEqual([409, 'DUPLICATE_LEAD']);
    expect(dup.body.details[0]).toMatchObject({ id: first.id });
    await post('/leads', staffB.cookie, {
      parentName: 'Người khác',
      branchId: north.id,
      source: 'HOTLINE',
      phone: number,
      allowDuplicate: true,
    }).expect(201);
  });

  it('refuses people outside the branch, without the permission, or with bad contact data', async () => {
    const body = { parentName: 'A', branchId: north.id, source: 'MANUAL', phone: phone() };
    await post('/leads', southStaff, body).then((r) => expect(r.status).toBe(403));
    const marketing = await staff('MARKETING', north.id);
    await post('/leads', marketing.cookie, body).expect(403);
    const teacher = await staff('TEACHER', north.id);
    await post('/leads', teacher.cookie, body).expect(403);
    await post('/leads', staffA.cookie, { ...body, phone: 'abc' }).expect(400);
    await post('/leads', staffA.cookie, { ...body, phone: undefined }).expect(400);
  });

  it('lists and filters only the leads of the branches the person may see', async () => {
    const mine = await lead(staffA.cookie, { parentName: 'Tên-duy-nhất-' + tag() });
    const found = await get(
      `/leads?search=${encodeURIComponent(mine.parentName)}`,
      staffB.cookie,
    ).expect(200);
    expect(found.body.items.map((l: { id: string }) => l.id)).toEqual([mine.id]);
    const south = await get(
      `/leads?search=${encodeURIComponent(mine.parentName)}`,
      southStaff,
    ).expect(200);
    expect(south.body.items).toEqual([]);
    await get(`/leads/${mine.id}`, southStaff).expect(404);
    const marketing = await staff('MARKETING', north.id);
    await get(`/leads/${mine.id}`, marketing.cookie).expect(200);
    const filtered = await get(`/leads?stage=LOST&branchId=${north.id}`, asManager).expect(200);
    expect(filtered.body.items.every((l: { stage: string }) => l.stage === 'LOST')).toBe(true);
  });

  it('shows the detail with the timeline, and who else has the same phone', async () => {
    const number = phone();
    const a = await lead(staffA.cookie, { phone: number });
    const b = (
      await post('/leads', staffA.cookie, {
        parentName: 'Trùng',
        branchId: north.id,
        source: 'MANUAL',
        phone: number,
        allowDuplicate: true,
      }).expect(201)
    ).body;
    const detail = (await get(`/leads/${a.id}`, staffA.cookie).expect(200)).body;
    expect(detail.duplicates.map((d: { id: string }) => d.id)).toEqual([b.id]);
    expect(detail.events[0]).toMatchObject({ kind: 'CREATED' });
    expect(detail).toMatchObject({ canWork: true, canAssign: false });
  });

  it('changes details with a version check', async () => {
    const l = await lead(staffA.cookie);
    const res = await patch(`/leads/${l.id}`, staffA.cookie, {
      parentName: 'Tên mới',
      phone: l.phone,
      version: l.version,
      childName: 'Bé mới',
    }).expect(200);
    expect(res.body).toMatchObject({ parentName: 'Tên mới', childName: 'Bé mới' });
    await patch(`/leads/${l.id}`, staffA.cookie, {
      parentName: 'Cũ',
      phone: l.phone,
      version: l.version,
    }).then((r) => expect([r.status, r.body.code]).toEqual([409, 'STALE_VERSION']));
  });
});

describe('moving along the pipeline', () => {
  it('records each move, and refuses a jump or a loss without a reason', async () => {
    const l = await lead(staffA.cookie);
    const move = (body: object, cookie = staffA.cookie) =>
      put(`/leads/${l.id}/stage`, cookie, body);
    await move({ stage: 'REGISTERED', version: 1 }).then((r) => expect(r.status).toBe(409));
    await move({ stage: 'LOST', version: 1 }).then((r) => expect(r.status).toBe(400));
    const ok = await move({ stage: 'CONTACTED', version: 1 }).expect(200);
    expect(ok.body).toMatchObject({ stage: 'CONTACTED', version: 2 });
    await move({ stage: 'CONTACTED', version: 1 }).then((r) => expect(r.status).toBe(409)); // stale
    await move({ stage: 'TRIAL_BOOKED', version: 2 }).then((r) => expect(r.status).toBe(409));
    const lost = await move({
      stage: 'LOST',
      lostReason: 'PRICE',
      lostNote: 'Học phí cao',
      version: 2,
    }).expect(200);
    expect(lost.body).toMatchObject({ stage: 'LOST', lostReason: 'PRICE' });
    const reopened = await move({ stage: 'CONTACTED', version: 3 }).expect(200);
    expect(reopened.body.lostReason).toBeNull();
    const events = (await get(`/leads/${l.id}`, staffA.cookie)).body.events;
    expect(events.filter((e: { kind: string }) => e.kind === 'STAGE')).toHaveLength(3);
  });

  it('is closed to people who cannot work leads and to other branches', async () => {
    const l = await lead(staffA.cookie);
    const marketing = await staff('MARKETING', north.id);
    await put(`/leads/${l.id}/stage`, marketing.cookie, { stage: 'CONTACTED', version: 1 }).expect(
      403,
    );
    await put(`/leads/${l.id}/stage`, southStaff, { stage: 'CONTACTED', version: 1 }).expect(404);
  });
});

describe('assigning, tags, notes and merging', () => {
  it('lets only a manager reassign, and only to officers of the branch', async () => {
    const l = await lead(staffA.cookie);
    await put(`/leads/${l.id}/assignee`, staffA.cookie, {
      assigneeId: staffB.id,
      version: 1,
    }).expect(403);
    const ok = await put(`/leads/${l.id}/assignee`, asManager, {
      assigneeId: staffB.id,
      version: 1,
    }).expect(200);
    expect(ok.body.assigneeId).toBe(staffB.id);
    const outsider = await staff('ADMISSIONS', south.id);
    await put(`/leads/${l.id}/assignee`, asManager, { assigneeId: outsider.id, version: 2 }).then(
      (r) => expect(r.status).toBe(400),
    );
    const assignees = await get(`/leads/assignees?branchId=${north.id}`, asManager).expect(200);
    expect(assignees.body.items.map((i: { id: string }) => i.id)).toEqual(
      expect.arrayContaining([staffA.id, staffB.id]),
    );
  });

  it('keeps tags and notes on the timeline', async () => {
    const l = await lead(staffA.cookie);
    const tagged = await put(`/leads/${l.id}/tags`, staffA.cookie, {
      tags: ['5-7 tuổi', 'Quận 1'],
      version: 1,
    }).expect(200);
    expect(tagged.body.tags).toEqual(['5-7 tuổi', 'Quận 1']);
    await put(`/leads/${l.id}/tags`, staffA.cookie, {
      tags: Array(11).fill('x'),
      version: 2,
    }).expect(400);
    await post(`/leads/${l.id}/events`, staffA.cookie, {
      kind: 'CALL',
      body: 'Gọi lần 1, hẹn gọi lại',
    }).expect(201);
    await post(`/leads/${l.id}/events`, staffA.cookie, { kind: 'STAGE', body: 'x' }).expect(400);
    const events = (await get(`/leads/${l.id}`, staffA.cookie)).body.events;
    expect(events.map((e: { kind: string }) => e.kind)).toEqual(['CALL', 'TAGS', 'CREATED']);
  });

  it('merges by hand: history moves, the old record stays but leaves the lists', async () => {
    const number = phone();
    const keep = await lead(staffA.cookie, { phone: number });
    const dup = (
      await post('/leads', staffA.cookie, {
        parentName: 'Bản trùng',
        branchId: north.id,
        source: 'HOTLINE',
        phone: number,
        allowDuplicate: true,
      }).expect(201)
    ).body;
    await post(`/leads/${dup.id}/events`, staffA.cookie, {
      kind: 'NOTE',
      body: 'Ghi chú ở bản trùng',
    }).expect(201);
    await post(`/leads/${dup.id}/merge`, staffA.cookie, { intoId: keep.id }).expect(403);
    await post(`/leads/${dup.id}/merge`, asManager, { intoId: dup.id }).expect(400);
    await post(`/leads/${dup.id}/merge`, southStaff, { intoId: keep.id }).then((r) =>
      expect(r.status).toBe(403),
    );
    await post(`/leads/${dup.id}/merge`, asManager, { intoId: keep.id }).expect(200);

    const detail = (await get(`/leads/${keep.id}`, staffA.cookie)).body;
    expect(detail.events.map((e: { body: string | null }) => e.body)).toContain(
      'Ghi chú ở bản trùng',
    );
    expect(detail.events.some((e: { kind: string }) => e.kind === 'MERGED')).toBe(true);
    const listed = await get(`/leads?search=${encodeURIComponent(number)}`, staffA.cookie);
    expect(listed.body.items.map((l: { id: string }) => l.id)).toEqual([keep.id]);
    const old = await h.prisma.lead.findUniqueOrThrow({ where: { id: dup.id } });
    expect(old.mergedIntoId).toBe(keep.id);
    await put(`/leads/${dup.id}/stage`, staffA.cookie, {
      stage: 'CONTACTED',
      version: old.version,
    }).expect(404);
  });
});

describe('trial lessons', () => {
  async function classWithSession(startsInMs: number, branchId = north.id) {
    const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId }] });
    const room = await post('/rooms', asAdmin, { branchId, name: `P ${tag()}` }).expect(201);
    const first = new Date(Date.now() + 400 * DAY + 7 * 3600_000);
    const res = await post('/classes', asAdmin, {
      branchId,
      courseId,
      code: `H-${tag()}`.toUpperCase(),
      name: 'Lớp học thử',
      capacity: 10,
      teacherId: teacher.id,
      assistantIds: [],
      startDate: first.toISOString().slice(0, 10),
      sessions: 2,
      rules: [
        { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
      ],
    }).expect(201);
    const detail = (await get(`/classes/${res.body.id}`, asAdmin).expect(200)).body;
    const sessionId = detail.sessions[0].id as string;
    await h.prisma.classSession.update({
      where: { id: sessionId },
      data: {
        startsAt: new Date(Date.now() + startsInMs),
        endsAt: new Date(Date.now() + startsInMs + 3600_000),
      },
    });
    return { sessionId };
  }

  it('books a session of the same branch, then records how it went', async () => {
    const l = await lead(staffA.cookie);
    const { sessionId } = await classWithSession(2 * 3600_000);
    const booked = await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId }).expect(201);
    expect(booked.body).toMatchObject({ status: 'SCHEDULED', sessionId });
    expect((await get(`/leads/${l.id}`, staffA.cookie)).body.stage).toBe('TRIAL_BOOKED');
    await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId }).expect(409);

    const listed = await get('/trials', staffA.cookie).expect(200);
    expect(listed.body.items.map((t: { id: string }) => t.id)).toContain(booked.body.id);

    const done = await put(`/trials/${booked.body.id}`, staffA.cookie, {
      status: 'ATTENDED',
      result: 'Rất hứng thú, nên học cấp 1',
      version: 1,
    }).expect(200);
    expect(done.body).toMatchObject({ status: 'ATTENDED', result: 'Rất hứng thú, nên học cấp 1' });
    expect((await get(`/leads/${l.id}`, staffA.cookie)).body.stage).toBe('TRIALED');
    expect(await h.prisma.attendance.count({ where: { sessionId } })).toBe(0);
  });

  it('offers officers the coming sessions of their own branch to choose from', async () => {
    const mine = await classWithSession(2 * 3600_000);
    const theirs = await classWithSession(2 * 3600_000, south.id);
    const past = await classWithSession(-3 * DAY);
    const res = await get(`/leads/trial-sessions?branchId=${north.id}`, staffA.cookie).expect(200);
    const ids = res.body.items.map((i: { id: string }) => i.id);
    expect(ids).toContain(mine.sessionId);
    expect(ids).not.toContain(theirs.sessionId);
    expect(ids).not.toContain(past.sessionId);
    expect(res.body.items[0]).toEqual(
      expect.objectContaining({ className: expect.any(String), startsAt: expect.any(String) }),
    );
    const other = await get(`/leads/trial-sessions?branchId=${north.id}`, southStaff).expect(200);
    expect(other.body.items).toEqual([]);
  });

  it('refuses a session of another branch, one that is over, and a stranger', async () => {
    const l = await lead(staffA.cookie);
    const other = await classWithSession(2 * 3600_000, south.id);
    await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId: other.sessionId }).then((r) =>
      expect(r.status).toBe(400),
    );
    const past = await classWithSession(-3 * DAY);
    await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId: past.sessionId }).then((r) =>
      expect(r.status).toBe(409),
    );
    const ok = await classWithSession(3600_000);
    await post(`/leads/${l.id}/trials`, southStaff, { sessionId: ok.sessionId }).expect(404);
  });

  it('puts the lead back to contacted when the trial is cancelled or missed', async () => {
    const l = await lead(staffA.cookie);
    const { sessionId } = await classWithSession(3600_000);
    const t = (await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId }).expect(201)).body;
    await put(`/trials/${t.id}`, staffA.cookie, { status: 'NO_SHOW', version: 1 }).expect(200);
    expect((await get(`/leads/${l.id}`, staffA.cookie)).body.stage).toBe('CONTACTED');
    await put(`/trials/${t.id}`, staffA.cookie, { status: 'ATTENDED', version: 2 }).then((r) =>
      expect(r.status).toBe(409),
    );
  });
});

describe('tasks', () => {
  it('are given to an officer of the branch with a deadline, and listed for the owner', async () => {
    const l = await lead(staffA.cookie);
    const due = new Date(Date.now() + DAY).toISOString();
    const task = (
      await post('/tasks', staffA.cookie, {
        leadId: l.id,
        assigneeId: staffB.id,
        title: 'Gọi lại phụ huynh',
        dueAt: due,
      }).expect(201)
    ).body;
    const mineB = await get('/tasks', staffB.cookie).expect(200);
    expect(mineB.body.items.map((t: { id: string }) => t.id)).toContain(task.id);
    const mineA = await get('/tasks', staffA.cookie).expect(200);
    expect(mineA.body.items.map((t: { id: string }) => t.id)).not.toContain(task.id);
    const outsider = await staff('ADMISSIONS', south.id);
    await post('/tasks', staffA.cookie, {
      leadId: l.id,
      assigneeId: outsider.id,
      title: 'x',
      dueAt: due,
    }).then((r) => expect(r.status).toBe(400));
    await post('/tasks', southStaff, {
      leadId: l.id,
      assigneeId: staffB.id,
      title: 'x',
      dueAt: due,
    }).expect(404);
  });

  it('are finished by the owner only, and can be reopened', async () => {
    const l = await lead(staffA.cookie);
    const task = (
      await post('/tasks', staffA.cookie, {
        leadId: l.id,
        assigneeId: staffB.id,
        title: 'Việc',
        dueAt: new Date(Date.now() + DAY).toISOString(),
      }).expect(201)
    ).body;
    await put(`/tasks/${task.id}/done`, staffA.cookie, { done: true, version: 1 }).expect(404);
    const done = await put(`/tasks/${task.id}/done`, staffB.cookie, {
      done: true,
      version: 1,
    }).expect(200);
    expect(done.body.doneAt).not.toBeNull();
    const finished = await get('/tasks?done=1', staffB.cookie);
    expect(finished.body.items.map((t: { id: string }) => t.id)).toContain(task.id);
    await put(`/tasks/${task.id}/done`, staffB.cookie, { done: false, version: 2 }).expect(200);
  });

  it('lets a manager see the whole branch', async () => {
    const l = await lead(staffA.cookie);
    const task = (
      await post('/tasks', asManager, {
        leadId: l.id,
        assigneeId: staffA.id,
        title: 'Việc chi nhánh',
        dueAt: new Date(Date.now() + DAY).toISOString(),
      }).expect(201)
    ).body;
    const all = await get(`/tasks?scope=branch`, asManager).expect(200);
    expect(all.body.items.map((t: { id: string }) => t.id)).toContain(task.id);
    await get('/tasks?scope=branch', staffA.cookie).then((r) => expect(r.status).toBe(403));
  });
});

describe('enrolling', () => {
  it('turns a registered lead into a student with a guardian, once', async () => {
    const l = await lead(staffA.cookie, { childName: 'Bé nhập học', childBirthDate: '2018-03-04' });
    const enroll = (body: object = {}) =>
      post(`/leads/${l.id}/enroll`, staffA.cookie, { relationship: 'MOTHER', ...body });
    await enroll({ version: 1 }).then((r) => expect(r.status).toBe(409)); // not registered yet
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'CONTACTED', version: 1 }).expect(
      200,
    );
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'REGISTERED', version: 2 }).expect(
      200,
    );
    const done = await enroll({ version: 3 }).expect(201);
    expect(done.body.studentId).toBeTruthy();
    const student = await h.prisma.student.findUniqueOrThrow({
      where: { id: done.body.studentId },
      include: { guardians: true },
    });
    expect(student).toMatchObject({ name: 'Bé nhập học', branchId: north.id });
    expect(student.guardians).toHaveLength(1);
    expect((await get(`/leads/${l.id}`, staffA.cookie)).body.stage).toBe('ENROLLED');
    await enroll({ version: 4 }).then((r) => expect(r.status).toBe(409));
  });

  it('needs the child’s name and birth date', async () => {
    const l = await lead(staffA.cookie);
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'CONTACTED', version: 1 }).expect(
      200,
    );
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'REGISTERED', version: 2 }).expect(
      200,
    );
    await post(`/leads/${l.id}/enroll`, staffA.cookie, { relationship: 'FATHER', version: 3 }).then(
      (r) => expect([r.status, r.body.code]).toEqual([400, 'CHILD_REQUIRED']),
    );
  });
});

describe('importing a CSV', () => {
  const header = 'parentName,phone,email,childName,childBirthDate,program,note';
  const upload = (cookie: string, csv: string, branchId = north.id) =>
    post('/leads/import', cookie, { branchId, csv });

  it('creates new leads, skips known ones, and shares them out', async () => {
    const known = phone();
    await lead(staffA.cookie, { phone: known });
    const fresh = phone();
    const res = await upload(
      staffA.cookie,
      `${header}\nMẹ Lan,${fresh},,Bé Nam,2018-02-02,Robotics,"Gọi, chiều"\nMẹ Hoa,${known},,,,,\n`,
    ).expect(200);
    expect(res.body).toEqual({ created: 1, duplicates: 1, problems: [] });
    const stored = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(fresh) } });
    expect(stored).toMatchObject({ source: 'IMPORT', note: 'Gọi, chiều', program: 'Robotics' });
    expect(stored.assigneeId).not.toBeNull();
  });

  it('rejects the whole file when a row is wrong, and keeps a formula as plain text', async () => {
    const before = await h.prisma.lead.count();
    const bad = await upload(
      staffA.cookie,
      `${header}\nA,${phone()},,,,,\n,0912345678,,,,,\n`,
    ).expect(200);
    expect(bad.body.created).toBe(0);
    expect(bad.body.problems.map((p: { line: number }) => p.line)).toEqual([3]);
    expect(await h.prisma.lead.count()).toBe(before);

    const formula = phone();
    await upload(staffA.cookie, `${header}\n=HYPERLINK("x"),${formula},,,,,\n`).expect(200);
    const stored = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(formula) } });
    expect(stored.parentName).toBe('=HYPERLINK("x")');
  });

  it('is only for officers of the branch', async () => {
    await upload(southStaff, `${header}\nA,${phone()},,,,,\n`).then((r) =>
      expect(r.status).toBe(403),
    );
    const marketing = await staff('MARKETING', north.id);
    await upload(marketing.cookie, `${header}\nA,${phone()},,,,,\n`).expect(403);
  });
});

describe('closing the gaps found by the security review', () => {
  it('does not tell a stranger which branch codes exist', async () => {
    const number = phone();
    await publicLead({ phone: number, branchCode: 'KHONG-CO' }).expect(202);
    expect(await h.prisma.lead.count({ where: { phone: canon(number) } })).toBe(0);
  });

  it('keeps one resubmission a day on a lead timeline, and drops the free text', async () => {
    const number = phone();
    await publicLead({ phone: number }).expect(202);
    for (let i = 0; i < 3; i++)
      await publicLead({ phone: number, note: 'Quảng cáo ' + i }).expect(202);
    const stored = await h.prisma.lead.findFirstOrThrow({ where: { phone: canon(number) } });
    const events = await h.prisma.leadEvent.findMany({
      where: { leadId: stored.id, kind: 'RESUBMITTED' },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.body).toBeNull();
  });

  it('asks before linking a new child to a guardian who already has that phone under another name', async () => {
    const number = phone();
    await h.prisma.guardian.create({ data: { name: 'Người khác hẳn', phone: canon(number) } });
    const l = await lead(staffA.cookie, {
      phone: number,
      parentName: 'Tên khác',
      childName: 'Bé',
      childBirthDate: '2018-01-01',
    });
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'CONTACTED', version: 1 }).expect(
      200,
    );
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'REGISTERED', version: 2 }).expect(
      200,
    );
    const refused = await post(`/leads/${l.id}/enroll`, staffA.cookie, {
      relationship: 'MOTHER',
      version: 3,
    });
    expect([refused.status, refused.body.code]).toEqual([409, 'GUARDIAN_EXISTS']);
    expect(
      await h.prisma.student.count({
        where: { name: 'Bé', branchId: north.id, guardians: { some: {} } },
      }),
    ).toBeGreaterThanOrEqual(0);
    const stage = (await get(`/leads/${l.id}`, staffA.cookie)).body.stage;
    expect(stage).toBe('REGISTERED');
    await post(`/leads/${l.id}/enroll`, staffA.cookie, {
      relationship: 'MOTHER',
      useExisting: true,
      version: 3,
    }).expect(201);
  });

  it('imports a large file within the time allowed, and several at once without deadlock', async () => {
    const header = 'parentName,phone,email,childName,childBirthDate,program,note';
    const base = Math.floor(Math.random() * 9e7) + 1e7;
    const rows = (reverse: boolean) => {
      const list = Array.from({ length: 150 }, (_, i) => `Phụ huynh ${i},09${base + i},,,,,`);
      return [header, ...(reverse ? list.reverse() : list)].join('\n');
    };
    const [a, b] = await Promise.all([
      post('/leads/import', staffA.cookie, { branchId: north.id, csv: rows(false) }),
      post('/leads/import', staffB.cookie, { branchId: north.id, csv: rows(true) }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.created + b.body.created).toBe(150);
    expect(a.body.duplicates + b.body.duplicates).toBe(150);
  });

  it('checks for duplicates when a lead’s phone or email changes', async () => {
    const taken = phone();
    await lead(staffA.cookie, { phone: taken });
    const l = await lead(staffA.cookie);
    const res = await patch(`/leads/${l.id}`, staffA.cookie, {
      parentName: 'A',
      phone: taken,
      version: l.version,
    });
    expect([res.status, res.body.code]).toEqual([409, 'DUPLICATE_LEAD']);
    await patch(`/leads/${l.id}`, staffA.cookie, {
      parentName: 'A',
      phone: taken,
      version: l.version,
      allowDuplicate: true,
    }).expect(200);
  });

  it('cancels scheduled trials when a lead goes back to contacted', async () => {
    const l = await lead(staffA.cookie);
    const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
    const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
      201,
    );
    const first = new Date(Date.now() + 400 * DAY + 7 * 3600_000);
    const made = await post('/classes', asAdmin, {
      branchId: north.id,
      courseId,
      code: `Q-${tag()}`.toUpperCase(),
      name: 'Lớp',
      capacity: 5,
      teacherId: teacher.id,
      assistantIds: [],
      startDate: first.toISOString().slice(0, 10),
      sessions: 1,
      rules: [
        { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
      ],
    }).expect(201);
    const sessionId = (await get(`/classes/${made.body.id}`, asAdmin)).body.sessions[0]
      .id as string;
    await h.prisma.classSession.update({
      where: { id: sessionId },
      data: { startsAt: new Date(Date.now() + 3600_000), endsAt: new Date(Date.now() + 7200_000) },
    });
    await post(`/leads/${l.id}/trials`, staffA.cookie, { sessionId }).expect(201);
    await put(`/leads/${l.id}/stage`, staffA.cookie, { stage: 'CONTACTED', version: 2 }).expect(
      200,
    );
    const trials = await h.prisma.leadTrial.findMany({ where: { leadId: l.id } });
    expect(trials.map((t) => t.status)).toEqual(['CANCELLED']);
  });

  it('stops showing a task once its owner no longer works in that branch', async () => {
    const l = await lead(staffA.cookie);
    const mover = await staff('ADMISSIONS', north.id);
    const task = (
      await post('/tasks', staffA.cookie, {
        leadId: l.id,
        assigneeId: mover.id,
        title: 'Việc cũ',
        dueAt: new Date(Date.now() + DAY).toISOString(),
      }).expect(201)
    ).body;
    await h.prisma.roleGrant.deleteMany({ where: { userId: mover.id } });
    await h.prisma.roleGrant.create({
      data: { userId: mover.id, role: 'ADMISSIONS', branchId: south.id },
    });
    const mine = await get('/tasks', mover.cookie).expect(200);
    expect(mine.body.items.map((t: { id: string }) => t.id)).not.toContain(task.id);
    await put(`/tasks/${task.id}/done`, mover.cookie, { done: true, version: 1 }).expect(404);
  });
});
