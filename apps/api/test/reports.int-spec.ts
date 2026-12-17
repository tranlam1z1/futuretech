import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asManager: string;
let asMarketing: string;
let asAcademic: string;
let consultantA: { id: string; name: string };
let consultantB: { id: string };

const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const today = new Date().toISOString().slice(0, 10);
const range = `from=${today}&to=${today}`;

type Source = 'WEBSITE' | 'FACEBOOK' | 'ZALO';
type Stage = 'NEW' | 'ENROLLED' | 'LOST';
const lead = (
  branchId: string,
  stage: Stage,
  extra: { assigneeId?: string; source?: Source; utmCampaign?: string; mergedIntoId?: string } = {},
) =>
  h.prisma.lead.create({
    data: {
      branchId,
      parentName: 'Phụ huynh giả',
      phone: `+849${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
      source: extra.source ?? 'WEBSITE',
      stage,
      ...(stage === 'LOST' ? { lostReason: 'Không liên lạc được' } : {}),
      ...extra,
    },
  });

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `R-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }] }));
  const withRole = async (role: 'BRANCH_MANAGER' | 'MARKETING' | 'ACADEMIC') =>
    signIn(h, (await createUser(h, { grants: [{ role, branchId: north.id }] })).email);
  [asManager, asMarketing, asAcademic] = await Promise.all([
    withRole('BRANCH_MANAGER'),
    withRole('MARKETING'),
    withRole('ACADEMIC'),
  ]);
  const a = await h.prisma.user.update({
    where: {
      id: (await createUser(h, { grants: [{ role: 'ADMISSIONS', branchId: north.id }] })).id,
    },
    data: { name: 'Tư vấn A' },
  });
  consultantA = { id: a.id, name: a.name };
  consultantB = await createUser(h, { grants: [{ role: 'ADMISSIONS', branchId: north.id }] });

  const merged = await lead(north.id, 'NEW');
  await lead(north.id, 'NEW', { mergedIntoId: merged.id }); // a duplicate: never counted
  await lead(north.id, 'ENROLLED', {
    assigneeId: a.id,
    source: 'FACEBOOK',
    utmCampaign: 'He-2026',
  });
  await lead(north.id, 'ENROLLED', {
    assigneeId: a.id,
    source: 'FACEBOOK',
    utmCampaign: 'He-2026',
  });
  await lead(north.id, 'LOST', { assigneeId: a.id, source: 'ZALO' });
  await lead(north.id, 'NEW', { assigneeId: consultantB.id });
  const withCalls = await lead(north.id, 'NEW', { assigneeId: a.id });
  await h.prisma.leadEvent.createMany({
    data: [
      { leadId: withCalls.id, kind: 'CALL', actorId: a.id },
      { leadId: withCalls.id, kind: 'CALL', actorId: a.id },
      { leadId: withCalls.id, kind: 'NOTE', actorId: a.id },
    ],
  });
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('dashboard', () => {
  it('counts leads once, skips merged duplicates and computes conversion', async () => {
    const res = await get(`/reports/dashboard?branchId=${north.id}&${range}`, asAdmin).expect(200);
    // 6 live leads: the merged copy is not counted. 2 enrolled of 6.
    expect(res.body.leads).toMatchObject({ total: 6, enrolled: 2, lost: 1, conversionRate: 33.3 });
    expect(res.body.funnel.find((f: { stage: string }) => f.stage === 'NEW').count).toBe(3);
    expect(res.body.byBranch).toHaveLength(1);
    expect(res.body.revenue).toEqual({ contracted: 0, collected: 0 });
  });

  it('shows "not applicable", not zero, where there is nothing to divide by', async () => {
    const res = await get(`/reports/dashboard?branchId=${south.id}&${range}`, asAdmin).expect(200);
    expect(res.body.leads).toMatchObject({ total: 0, conversionRate: null });
    expect(res.body.capacity).toMatchObject({ seats: 0, fillRate: null });
    expect(res.body.renewal).toMatchObject({ base: 0, rate: null });
  });

  it('keeps leads created outside the period out', async () => {
    const res = await get(
      `/reports/dashboard?branchId=${north.id}&from=2020-01-01&to=2020-01-02`,
      asAdmin,
    ).expect(200);
    expect(res.body.leads.total).toBe(0);
  });

  it('measures seats and renewals', async () => {
    const program = await call(h, 'post', '/programs', asAdmin)
      .send({ code: `P-${tag()}`, name: 'Robotics', area: 'R' })
      .expect(201);
    const course = await call(h, 'post', '/courses', asAdmin)
      .send({
        programId: program.body.id,
        code: `C-${tag()}`,
        name: 'Cấp 1',
        level: 1,
        ageMin: 6,
        ageMax: 12,
      })
      .expect(201);
    const mk = (n: string) =>
      h.prisma.schoolClass.create({
        data: {
          branchId: south.id,
          courseId: course.body.id,
          code: `K-${tag()}`.toUpperCase(),
          name: n,
          teacherId: consultantB.id,
          capacity: 10,
          startDate: new Date(),
        },
      });
    const [old, next] = [await mk('Lớp cũ'), await mk('Lớp mới')];
    const kid = () =>
      h.prisma.student.create({
        data: { name: `HV ${tag()}`, birthDate: new Date('2016-01-01'), branchId: south.id },
      });
    const [renews, leaves] = [await kid(), await kid()];
    const ended = new Date(Date.now() - 3_600_000);
    for (const s of [renews, leaves]) {
      await h.prisma.enrollment.create({
        data: {
          studentId: s.id,
          classId: old.id,
          status: 'COMPLETED',
          startedAt: new Date(Date.now() - 86_400_000),
          endedAt: ended,
        },
      });
    }
    await h.prisma.enrollment.create({
      data: { studentId: renews.id, classId: next.id, status: 'ACTIVE' },
    });

    const res = await get(`/reports/dashboard?branchId=${south.id}&${range}`, asAdmin).expect(200);
    expect(res.body.capacity).toEqual({ classes: 2, seats: 20, enrolled: 1, fillRate: 5 });
    expect(res.body.renewal).toEqual({ base: 2, renewed: 1, rate: 50 });
  });

  it('is limited to the permitted branches and roles', async () => {
    await get(`/reports/dashboard?branchId=${south.id}`, asManager).expect(404);
    await get(`/reports/dashboard?branchId=${north.id}&${range}`, asManager).expect(200);
    const own = await get(`/reports/dashboard?${range}`, asMarketing).expect(200);
    expect(own.body.byBranch.every((b: { branchId: string }) => b.branchId === north.id)).toBe(
      true,
    );
    // Marketing may read the dashboard but not the money in it.
    expect(own.body.revenue).toBeNull();
    await get('/reports/dashboard', asAcademic).expect(403);
    await get('/reports/consultants', asAcademic).expect(403);
    await get('/reports/channels', asAcademic).expect(403);
  });

  it('rejects a backwards or malformed period', async () => {
    await get('/reports/dashboard?from=2026-02-01&to=2026-01-01', asAdmin).expect(400);
    await get('/reports/dashboard?from=hôm-qua', asAdmin).expect(400);
  });
});

describe('consultant report', () => {
  it('lists leads, calls and wins per person, including unassigned leads', async () => {
    const res = await get(`/reports/consultants?branchId=${north.id}&${range}`, asAdmin).expect(
      200,
    );
    const byName = (name: string) => res.body.items.find((i: { name: string }) => i.name === name);
    expect(byName(consultantA.name)).toMatchObject({
      leads: 4,
      calls: 2,
      enrolled: 2,
      conversionRate: 50,
      revenue: 0,
    });
    expect(
      res.body.items.find((i: { userId: string }) => i.userId === consultantB.id),
    ).toMatchObject({
      leads: 1,
      calls: 0,
      conversionRate: 0,
    });
    expect(byName('Chưa phân công')).toMatchObject({ leads: 1 });

    // Without the right to see money there is no figure at all.
    const noMoney = await get(`/reports/consultants?branchId=${north.id}&${range}`, asMarketing);
    expect(noMoney.body.items.every((i: { revenue: unknown }) => i.revenue === null)).toBe(true);
    expect(noMoney.body.items).not.toHaveLength(0);
  });
});

describe('channel report', () => {
  it('groups by source and campaign and says costs are unknown', async () => {
    const res = await get(`/reports/channels?branchId=${north.id}&${range}`, asMarketing).expect(
      200,
    );
    const source = (name: string) =>
      res.body.bySource.find((s: { name: string }) => s.name === name);
    expect(source('FACEBOOK')).toMatchObject({
      leads: 2,
      enrolled: 2,
      conversionRate: 100,
      cac: null,
    });
    expect(source('ZALO')).toMatchObject({
      leads: 1,
      enrolled: 0,
      conversionRate: 0,
      costPerLead: null,
    });
    expect(res.body.byCampaign).toEqual([
      { name: 'He-2026', leads: 2, enrolled: 2, conversionRate: 100, costPerLead: null, cac: null },
    ]);
  });
});

describe('campaign cost (CRM-08, CRM-40)', () => {
  it('gives cost per lead and CAC for a costed campaign, organisation-wide only', async () => {
    const code = `camp-${tag()}`;
    await call(h, 'post', '/campaigns', asAdmin)
      .send({
        code,
        name: 'Chiến dịch giả',
        channel: 'Facebook',
        cost: 3_000_000,
        startDate: today,
        endDate: today,
      })
      .expect(201);
    await lead(north.id, 'ENROLLED', { source: 'FACEBOOK', utmCampaign: code });
    await lead(north.id, 'NEW', { source: 'FACEBOOK', utmCampaign: code });
    await lead(south.id, 'LOST', { source: 'FACEBOOK', utmCampaign: code });

    const whole = await get(`/reports/channels?${range}`, asAdmin).expect(200);
    expect(whole.body.byCampaign.find((c: { name: string }) => c.name === code)).toEqual({
      name: code,
      leads: 3,
      enrolled: 1,
      conversionRate: 33.3,
      costPerLead: 1_000_000,
      cac: 3_000_000,
    });
    // A branch cannot be charged with an organisation-wide cost.
    const branch = await get(`/reports/channels?branchId=${north.id}&${range}`, asAdmin).expect(
      200,
    );
    expect(branch.body.byCampaign.find((c: { name: string }) => c.name === code)).toMatchObject({
      leads: 2,
      costPerLead: null,
      cac: null,
    });
    await call(h, 'post', '/campaigns', asAcademic)
      .send({
        code: `x-${tag()}`,
        name: 'x',
        channel: 'x',
        cost: 1,
        startDate: today,
        endDate: today,
      })
      .expect(403);
  });
});
