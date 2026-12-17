/**
 * P1 verification of CRM capabilities written in the autonomous batches without their own tests:
 * routing rules and the untouched-lead alert (CRM-05), trial reminders (CRM-11), segments
 * (CRM-14), form data export (WEB-32), Excel / Google Sheets import and the open API (CRM-46).
 */
import { csvToXlsx, deliverWebhooks, runReminders } from '@futuretech/backend-core';
import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, startApp, type TestUser } from './support.js';

let h: Harness;
let north: { id: string; code: string };
let south: { id: string; code: string };
let asAdmin: string;
let asManager: string; // north
let officerA: TestUser & { cookie: string }; // admissions, north
let officerB: TestUser & { cookie: string }; // admissions, north
let southOfficer: TestUser & { cookie: string };
let courseId: string;

const HOUR = 3600_000;
const tag = () => randomUUID().slice(0, 8);
const phone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const canon = (value: string) => `+84${value.replace(/^\+?84|^0/, '')}`;
const get = (path: string, cookie?: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string | undefined, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);

async function person(
  role: 'ADMISSIONS' | 'MARKETING' | 'TEACHER' | 'ACCOUNTANT',
  branchId: string,
) {
  const user = await createUser(h, { grants: [{ role, branchId }] });
  return { ...user, cookie: await signIn(h, user.email) };
}

const lead = async (cookie: string, body: object = {}) =>
  (
    await post('/leads', cookie, {
      parentName: 'Phụ huynh giả',
      branchId: north.id,
      source: 'MANUAL',
      phone: phone(),
      ...body,
    }).expect(201)
  ).body as { id: string; code: string; assigneeId: string | null };

const websiteLead = async (body: object) => {
  const number = phone();
  await call(h, 'post', '/public/leads')
    .send({
      parentName: 'Phụ huynh giả',
      branchCode: north.code,
      consent: true,
      phone: number,
      ...body,
    })
    .expect(202);
  return h.prisma.lead.findFirstOrThrow({ where: { phone: canon(number) } });
};

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `G-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Cơ sở Bắc giả'), branch('Cơ sở Nam giả')]);
  asAdmin = await signIn(h, (await createUser(h, { grants: [{ role: 'ADMIN' }] })).email);
  asManager = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }] })).email,
  );
  officerA = await person('ADMISSIONS', north.id);
  officerB = await person('ADMISSIONS', north.id);
  southOfficer = await person('ADMISSIONS', south.id);
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'Robotics',
  }).expect(201);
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

describe('CRM-05 routing rules', () => {
  it('send leads of a source to the named officer, and the rotation resumes once removed', async () => {
    const rules = await post('/lead-routing-rules', asManager, {
      branchId: north.id,
      source: 'FACEBOOK',
      assigneeId: officerB.id,
    }).expect(201);
    const rule = rules.body.items.find(
      (r: { source: string | null }) => r.source === 'FACEBOOK',
    ) as { id: string; assigneeName: string };
    expect(rule.assigneeName).toBeTruthy();

    const owners = async (source: string) => {
      const ids: (string | null)[] = [];
      for (let i = 0; i < 4; i += 1) {
        const created = await lead(officerA.cookie, { source });
        ids.push((await h.prisma.lead.findUniqueOrThrow({ where: { id: created.id } })).assigneeId);
      }
      return ids;
    };
    // Every Facebook lead goes to the named officer; other sources keep the rotation.
    expect(new Set(await owners('FACEBOOK'))).toEqual(new Set([officerB.id]));
    expect(new Set(await owners('ZALO'))).toEqual(new Set([officerA.id, officerB.id]));

    await post(`/lead-routing-rules/${rule.id}/remove`, asManager).expect(200);
    expect(new Set(await owners('FACEBOOK'))).toEqual(new Set([officerA.id, officerB.id]));
    const after = await get('/lead-routing-rules', asManager).expect(200);
    expect(after.body.items.map((r: { id: string }) => r.id)).not.toContain(rule.id);
    const audits = await h.prisma.auditEvent.findMany({
      where: { objectType: 'lead_routing_rule', objectId: rule.id },
    });
    expect(audits.map((a) => a.action).sort()).toEqual([
      'crm.routing_rule_created',
      'crm.routing_rule_removed',
    ]);
  });

  it('match a programme by its words, whatever the case', async () => {
    await post('/lead-routing-rules', asManager, {
      branchId: north.id,
      program: 'lego',
      assigneeId: officerA.id,
    }).expect(201);
    for (let i = 0; i < 3; i += 1) {
      const stored = await websiteLead({ program: `LEGO Spike ${tag()}` });
      expect(stored.assigneeId).toBe(officerA.id);
    }
  });

  it('name only an officer of the branch, and stay inside the branches of the manager', async () => {
    await post('/lead-routing-rules', asManager, {
      branchId: north.id,
      source: 'ZALO',
      assigneeId: southOfficer.id,
    }).expect(400);
    await post('/lead-routing-rules', asManager, {
      branchId: south.id,
      source: 'ZALO',
      assigneeId: southOfficer.id,
    }).then((r) => expect([403, 404]).toContain(r.status));
    await post('/lead-routing-rules', asManager, {
      branchId: north.id,
      assigneeId: officerA.id,
    }).expect(400);
    // Officers work leads but do not set the rules.
    await get('/lead-routing-rules', officerA.cookie).expect(403);
    const southRule = await post('/lead-routing-rules', asAdmin, {
      branchId: south.id,
      source: 'ZALO',
      assigneeId: southOfficer.id,
    }).expect(201);
    const id = southRule.body.items.find(
      (r: { branchName: string }) => r.branchName === 'Cơ sở Nam giả',
    ).id as string;
    const seen = await get('/lead-routing-rules', asManager).expect(200);
    expect(seen.body.items.map((r: { id: string }) => r.id)).not.toContain(id);
    await post(`/lead-routing-rules/${id}/remove`, asManager).then((r) =>
      expect([403, 404]).toContain(r.status),
    );
  });
});

describe('CRM-05 untouched leads and CRM-11 trial reminders', () => {
  it('warn the owner once about a new lead left for a day, not about a contacted one', async () => {
    const waiting = await lead(asManager, { assigneeId: officerA.id });
    const touched = await lead(asManager, { assigneeId: officerA.id });
    await h.prisma.lead.updateMany({
      where: { id: { in: [waiting.id, touched.id] } },
      data: { createdAt: new Date(Date.now() - 30 * HOUR), assigneeId: officerA.id },
    });
    await h.prisma.lead.update({ where: { id: touched.id }, data: { stage: 'CONTACTED' } });
    await runReminders(h.prisma);
    await runReminders(h.prisma);
    const notes = await h.prisma.notification.findMany({
      where: { userId: officerA.id, dedupeKey: { startsWith: 'lead-stale:' } },
    });
    expect(notes.filter((n) => n.dedupeKey === `lead-stale:${waiting.id}`)).toHaveLength(1);
    expect(notes.some((n) => n.dedupeKey === `lead-stale:${touched.id}`)).toBe(false);
    const inbox = await get('/me/notifications', officerA.cookie).expect(200);
    expect(JSON.stringify(inbox.body)).toContain('Lead chưa được liên hệ');
  });

  it('remind the owner of a trial class within a day, once', async () => {
    const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
    const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
      201,
    );
    const first = new Date(Date.now() + 500 * 24 * HOUR);
    const created = await post('/classes', asAdmin, {
      branchId: north.id,
      courseId,
      code: `T-${tag()}`.toUpperCase(),
      name: 'Lớp học thử giả',
      capacity: 10,
      teacherId: teacher.id,
      assistantIds: [],
      startDate: first.toISOString().slice(0, 10),
      sessions: 1,
      rules: [
        { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
      ],
    }).expect(201);
    const detail = (await get(`/classes/${created.body.id}`, asAdmin).expect(200)).body;
    const sessionId = detail.sessions[0].id as string;
    await h.prisma.classSession.update({
      where: { id: sessionId },
      data: { startsAt: new Date(Date.now() + 5 * HOUR), endsAt: new Date(Date.now() + 6 * HOUR) },
    });
    const l = await lead(officerA.cookie);
    await h.prisma.lead.update({ where: { id: l.id }, data: { assigneeId: officerA.id } });
    const trial = await post(`/leads/${l.id}/trials`, officerA.cookie, { sessionId }).expect(201);
    await runReminders(h.prisma);
    await runReminders(h.prisma);
    const notes = await h.prisma.notification.findMany({
      where: { userId: officerA.id, dedupeKey: { startsWith: `trial:${trial.body.id}:` } },
    });
    expect(notes).toHaveLength(1);
    expect(notes[0]?.title).toBe('Lịch học thử sắp tới');
  });
});

describe('CRM-14 segments', () => {
  it('count open leads by age, programme, area and tag, within the reader’s branches', async () => {
    const label = `vip-${tag()}`;
    const mine = await lead(officerA.cookie, {
      program: `Coding ${label}`,
      childBirthDate: `${new Date().getUTCFullYear() - 9}-03-01`,
    });
    await put(`/leads/${mine.id}/tags`, officerA.cookie, { tags: [label], version: 1 }).then((r) =>
      expect([200, 409]).toContain(r.status),
    );
    await h.prisma.lead.update({ where: { id: mine.id }, data: { tags: [label] } });
    const lost = await lead(officerA.cookie, { program: `Coding ${label}` });
    await h.prisma.lead.update({
      where: { id: lost.id },
      data: { stage: 'LOST', lostReason: 'OTHER', tags: [label] },
    });
    await post('/leads', southOfficer.cookie, {
      parentName: 'Phụ huynh Nam',
      branchId: south.id,
      source: 'MANUAL',
      phone: phone(),
      program: `Coding ${label}`,
    }).expect(201);

    const res = await get('/lead-segments', officerA.cookie).expect(200);
    const text = JSON.stringify(res.body);
    expect(text).toContain('Độ tuổi');
    expect(text).toContain('Khu vực');
    expect(text).not.toContain('Cơ sở Nam giả');
    const items = (res.body.items ?? res.body) as {
      dimension: string;
      value: string;
      leads: number;
    }[];
    const byTag = items.find((i) => i.dimension === 'Thẻ' && i.value === label);
    expect(byTag?.leads).toBe(1); // the lost lead is left out
    const byProgram = items.find(
      (i) => i.dimension === 'Chương trình' && i.value === `Coding ${label}`,
    );
    expect(byProgram?.leads).toBe(1); // the south lead is not visible
    await get('/lead-segments', (await person('TEACHER', north.id)).cookie).expect(403);
  });
});

describe('WEB-32 form data export', () => {
  it('gives managers the leads of their branches as CSV and Excel, and records it', async () => {
    const campaign = `he-${tag()}`;
    const mine = await websiteLead({
      parentName: '=HYPERLINK("http://x.test")',
      utm: { source: 'google', campaign },
    });
    const theirs = await post('/leads', southOfficer.cookie, {
      parentName: `Nam ${tag()}`,
      branchId: south.id,
      source: 'MANUAL',
      phone: phone(),
    }).expect(201);

    const csv = await get('/lead-export', asManager).expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain(campaign);
    expect(csv.text).toContain(String(mine.number));
    expect(csv.text).not.toContain(theirs.body.parentName);
    expect(csv.text).not.toMatch(/(^|,)"?=HYPERLINK/m);

    const xlsx = await get('/lead-export.xlsx', asManager)
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');
    expect((xlsx.body as Buffer).subarray(0, 2).toString()).toBe('PK');

    expect(
      await h.prisma.auditEvent.count({
        where: { action: 'crm.leads_exported', objectType: 'lead' },
      }),
    ).toBeGreaterThanOrEqual(2);
    await get('/lead-export', officerA.cookie).expect(403);
  });
});

describe('CRM-46 import from Excel and Google Sheets', () => {
  it('reads the first sheet of an .xlsx as the same CSV the importer checks', async () => {
    const file = await csvToXlsx('Họ tên,Ngày sinh,Điện thoại\nBé Giả,2016-05-20,0912345678\n');
    const res = await post('/imports/xlsx', asAdmin, { data: file.toString('base64') }).expect(200);
    expect(res.body.text).toContain('Bé Giả');
    expect(res.body.text).toContain('0912345678'); // a phone keeps its leading zero
    await post('/imports/xlsx', asAdmin, {
      data: Buffer.from('không phải excel').toString('base64'),
    }).expect(400);
    await post('/imports/xlsx', asManager, { data: file.toString('base64') }).expect(403);
  });

  it('contacts nothing but Google for a sheet link', async () => {
    for (const url of [
      'http://docs.google.com/spreadsheets/d/x/pub?output=csv',
      'https://127.0.0.1/spreadsheets/x',
      'https://evil.example.test/spreadsheets/x',
      'https://x.googleusercontent.com/whatever',
    ]) {
      const res = await post('/imports/sheet', asAdmin, { url }).expect(400);
      expect(res.body.error?.message ?? JSON.stringify(res.body)).toContain('Google Sheets');
    }
    await post('/imports/sheet', asManager, {
      url: 'https://docs.google.com/spreadsheets/d/x/pub?output=csv',
    }).expect(403);
  });
});

describe('CRM-46 open API', () => {
  it('takes a lead with a live key only, and the key stops working when revoked', async () => {
    const created = await post('/developer/keys', asAdmin, { name: `Đối tác ${tag()}` }).expect(
      201,
    );
    const secret = created.body.secret as string;
    expect(secret).toMatch(/^ft_/);
    const stored = await h.prisma.apiKey.findFirstOrThrow({ orderBy: { createdAt: 'desc' } });
    expect(stored.hash).toMatch(/^[0-9a-f]{64}$/); // only a hash is kept
    expect(JSON.stringify(stored)).not.toContain(secret);

    const number = phone();
    const body = {
      parentName: 'Phụ huynh API',
      branchCode: north.code,
      consent: true,
      phone: number,
    };
    await call(h, 'post', '/open/leads').send(body).expect(401);
    await call(h, 'post', '/open/leads').set('x-api-key', 'ft_wrong').send(body).expect(401);
    await call(h, 'post', '/open/leads').set('x-api-key', secret).send(body).expect(202);
    expect(await h.prisma.lead.count({ where: { phone: canon(number) } })).toBe(1);
    await call(h, 'get', '/open/schedule').set('x-api-key', secret).expect(200);
    await call(h, 'get', '/open/courses').set('x-api-key', secret).expect(200);

    const settings = await get('/developer', asAdmin).expect(200);
    expect(JSON.stringify(settings.body)).not.toContain(secret);
    await post(`/developer/keys/${stored.id}/revoke`, asAdmin).expect(200);
    await call(h, 'get', '/open/schedule').set('x-api-key', secret).expect(401);
  });

  it('is managed by organisation administrators only, and refuses webhooks to private hosts', async () => {
    await get('/developer', asManager).then((r) => expect([403, 404]).toContain(r.status));
    await post('/developer/keys', asManager, { name: 'x' }).then((r) =>
      expect([403, 404]).toContain(r.status),
    );
    await post('/developer/webhooks', asAdmin, { url: 'http://example.test/hook' }).expect(400);
    const ok = await post('/developer/webhooks', asAdmin, { url: 'https://127.0.0.1/hook' }).expect(
      201,
    );
    expect(ok.body.secret).toMatch(/^whsec_/);
    const hook = await h.prisma.webhook.findFirstOrThrow({
      where: { url: 'https://127.0.0.1/hook', active: true },
      orderBy: { createdAt: 'desc' },
    });
    // Something happened after the hook was made: a lead.
    await post('/leads', asManager, {
      parentName: 'Sự kiện',
      branchId: north.id,
      source: 'MANUAL',
      phone: phone(),
    }).expect(201);
    // Delivery refuses an internal address: nothing is sent, the error is kept, the cursor stays.
    await deliverWebhooks(h.prisma, new Date(Date.now() + 5 * 60_000));
    const after = await h.prisma.webhook.findUniqueOrThrow({ where: { id: hook.id } });
    expect(after.lastError).toContain('nội bộ');
    expect(after.cursor.getTime()).toBe(hook.cursor.getTime());
    await post(`/developer/webhooks/${hook.id}/toggle`, asAdmin).expect(200);
    expect((await h.prisma.webhook.findUniqueOrThrow({ where: { id: hook.id } })).active).toBe(
      false,
    );
  });
});
