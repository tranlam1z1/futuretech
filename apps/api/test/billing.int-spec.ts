import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let north: { id: string };
let south: { id: string };
let asAdmin: string;
let asAccountant: string;
let asSouthAccountant: string;
let asManager: string;
let asTeacher: string;
let courseId: string;
let otherCourseId: string;
let classId: string;
let planId: string;
let teacherId: string;

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

async function accountant(branchId: string) {
  const user = await createUser(h, { grants: [{ role: 'ACCOUNTANT', branchId }], mfa: true });
  return signInAs(h, user);
}

async function newCourse() {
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
  return course.body.id as string;
}

async function newClass() {
  const room = await post('/rooms', asAdmin, { branchId: north.id, name: `P ${tag()}` }).expect(
    201,
  );
  const first = new Date(Date.now() + 500 * DAY + 7 * 3_600_000);
  return (
    await post('/classes', asAdmin, {
      branchId: north.id,
      courseId,
      code: `F-${tag()}`.toUpperCase(),
      name: 'Lớp học phí',
      capacity: 30,
      teacherId,
      assistantIds: [],
      startDate: first.toISOString().slice(0, 10),
      sessions: 2,
      rules: [
        { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
      ],
    }).expect(201)
  ).body.id as string;
}

async function enrolment(): Promise<string> {
  const student = (
    await post('/students', asAdmin, {
      name: `HV ${tag()}`,
      birthDate: '2016-05-20',
      branchId: north.id,
    }).expect(201)
  ).body;
  const e = (
    await post(`/classes/${classId}/enrollments`, asAdmin, { studentId: student.id }).expect(201)
  ).body;
  return (e.id ?? e.enrollmentId) as string;
}

const draft = (enrollmentId: string, extra: object = {}) =>
  post('/contracts', asAccountant, { enrollmentId, feePlanId: planId, quantity: 1, ...extra });
const confirmBody = (c: { version: number; total: number }, parts = 1) => ({
  version: c.version,
  signerName: 'Phụ huynh A',
  schedule: Array.from({ length: parts }, (_, n) => ({
    dueDate: iso(n === 0 ? -1 : 30 * n),
    amount:
      n === parts - 1
        ? c.total - Math.floor(c.total / parts) * (parts - 1)
        : Math.floor(c.total / parts),
  })),
});
const key = () => `k-${randomUUID()}`;

/** A confirmed contract of 1,000,000 dong in one instalment, due yesterday. */
async function confirmed(parts = 1) {
  const created = (await draft(await enrolment()).expect(201)).body;
  const done = (
    await post(
      `/contracts/${created.id}/confirm`,
      asAccountant,
      confirmBody(created, parts),
    ).expect(200)
  ).body;
  return done as {
    id: string;
    total: number;
    version: number;
    receivables: { id: string; amount: number }[];
  };
}

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `B-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true }));
  asAccountant = await accountant(north.id);
  asSouthAccountant = await accountant(south.id);
  asManager = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'BRANCH_MANAGER', branchId: north.id }] })).email,
  );
  const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: north.id }] });
  teacherId = teacher.id;
  asTeacher = await signIn(h, teacher.email);
  courseId = await newCourse();
  otherCourseId = await newCourse();
  await put(`/courses/${courseId}/teachers`, asAdmin, { userIds: [teacherId] });
  classId = await newClass();
  planId = (
    await post('/fee-plans', asAccountant, {
      branchId: north.id,
      courseId,
      name: 'Trọn khóa',
      unit: 'COURSE',
      amount: 1_000_000,
      validFrom: '2020-01-01',
      validTo: null,
      active: true,
    }).expect(201)
  ).body.id;
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('prices and discounts', () => {
  it('lets an accountant price a branch but not the whole organisation', async () => {
    const plan = {
      courseId,
      name: 'Toàn hệ thống',
      unit: 'COURSE',
      amount: 900_000,
      validFrom: '2020-01-01',
      validTo: null,
      active: true,
    };
    await post('/fee-plans', asAccountant, { ...plan, branchId: null }).expect(404);
    await post('/fee-plans', asAccountant, { ...plan, branchId: south.id }).expect(404);
    await post('/fee-plans', asAdmin, { ...plan, branchId: null }).expect(201);
    const list = await get(`/fee-plans?courseId=${courseId}`, asSouthAccountant).expect(200);
    const names = list.body.items.map((p: { name: string }) => p.name);
    expect(names).toContain('Toàn hệ thống');
    expect(names).not.toContain('Trọn khóa'); // a north-only price
  });

  it('refuses fractions, negatives and a window that ends before it starts', async () => {
    const base = {
      branchId: north.id,
      courseId,
      name: 'x',
      unit: 'COURSE',
      validFrom: '2026-02-01',
      validTo: null,
      active: true,
    };
    await post('/fee-plans', asAccountant, { ...base, amount: 1000.5 }).expect(400);
    await post('/fee-plans', asAccountant, { ...base, amount: -1 }).expect(400);
    await post('/fee-plans', asAccountant, { ...base, amount: 1, validTo: '2026-01-01' }).expect(
      400,
    );
  });

  it('keeps discount codes unique and percentages within 100', async () => {
    const code = `GIAM${tag()}`;
    const body = {
      code,
      name: 'Giảm',
      kind: 'PROMO',
      type: 'PERCENT',
      value: 10,
      validFrom: '2020-01-01',
      validTo: null,
      active: true,
    };
    await post('/discounts', asAdmin, body).expect(201);
    await post('/discounts', asAdmin, body).expect(409);
    await post('/discounts', asAdmin, { ...body, code: `X${tag()}`, value: 101 }).expect(400);
    await post('/discounts', asAccountant, { ...body, code: `Y${tag()}` }).expect(404);
  });
});

describe('contracts', () => {
  it('copies the price and the discount, and rounds a percentage down', async () => {
    const discount = (
      await post('/discounts', asAdmin, {
        code: `P${tag()}`,
        name: 'Anh chị em',
        kind: 'SIBLING',
        type: 'PERCENT',
        value: 15,
        validFrom: '2020-01-01',
        validTo: null,
        active: true,
      }).expect(201)
    ).body;
    const res = await draft(await enrolment(), { discountId: discount.id }).expect(201);
    expect(res.body).toMatchObject({
      status: 'DRAFT',
      listAmount: 1_000_000,
      discountAmount: 150_000,
      total: 850_000,
    });
    // Changing the price later does not change a contract already written.
    const plan = (await get(`/fee-plans?courseId=${courseId}`, asAccountant)).body.items.find(
      (p: { id: string }) => p.id === planId,
    );
    await put(`/fee-plans/${planId}`, asAccountant, { ...plan, amount: 2_000_000 }).expect(200);
    expect((await get(`/contracts/${res.body.id}`, asAccountant)).body.unitAmount).toBe(1_000_000);
    await put(`/fee-plans/${planId}`, asAccountant, {
      ...plan,
      amount: 1_000_000,
      version: plan.version + 1,
    }).expect(200);
  });

  it('allows one live contract per enrolment, and a new one after a cancel', async () => {
    const enrollmentId = await enrolment();
    const first = (await draft(enrollmentId).expect(201)).body;
    await draft(enrollmentId).expect(409);
    await post(`/contracts/${first.id}/cancel`, asAccountant, {
      version: first.version,
      reason: 'Nhập nhầm',
    }).expect(200);
    await draft(enrollmentId).expect(201);
  });

  it('rejects a price of another course, an expired discount and a foreign branch', async () => {
    const other = (
      await post('/fee-plans', asAdmin, {
        branchId: null,
        courseId: otherCourseId,
        name: 'Khóa khác',
        unit: 'COURSE',
        amount: 5,
        validFrom: '2020-01-01',
        validTo: null,
        active: true,
      }).expect(201)
    ).body;
    const enrollmentId = await enrolment();
    await draft(enrollmentId, { feePlanId: other.id }).expect(400);
    const expired = (
      await post('/discounts', asAdmin, {
        code: `OLD${tag()}`,
        name: 'Cũ',
        kind: 'PROMO',
        type: 'FIXED',
        value: 1,
        validFrom: '2020-01-01',
        validTo: '2020-12-31',
        active: true,
      }).expect(201)
    ).body;
    await draft(enrollmentId, { discountId: expired.id }).expect(400);
    await post('/contracts', asSouthAccountant, {
      enrollmentId,
      feePlanId: planId,
      quantity: 1,
    }).expect(404);
    await post('/contracts', asTeacher, { enrollmentId, feePlanId: planId, quantity: 1 }).expect(
      403,
    );
  });

  it('confirms only a schedule that adds up, once, on the current version', async () => {
    const created = (await draft(await enrolment()).expect(201)).body;
    const wrong = {
      version: created.version,
      schedule: [{ dueDate: iso(1), amount: created.total - 1 }],
    };
    await post(`/contracts/${created.id}/confirm`, asAccountant, wrong).expect(400);
    await post(`/contracts/${created.id}/confirm`, asAccountant, { ...wrong, version: 99 }).expect(
      409,
    );
    const ok = await post(
      `/contracts/${created.id}/confirm`,
      asAccountant,
      confirmBody(created, 3),
    ).expect(200);
    expect(ok.body.status).toBe('CONFIRMED');
    expect(
      ok.body.receivables
        .map((r: { amount: number }) => r.amount)
        .reduce((a: number, b: number) => a + b, 0),
    ).toBe(created.total);
    await post(`/contracts/${created.id}/confirm`, asAccountant, confirmBody(ok.body)).expect(409);
  });
});

describe('receipts', () => {
  it('records one receipt for a repeated request and flags the repeat', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    const body = { amount: 400_000, method: 'CASH', idempotencyKey: key() };
    const first = await post(`/receivables/${id}/payments`, asAccountant, body).expect(200);
    const again = await post(`/receivables/${id}/payments`, asAccountant, body).expect(200);
    expect(first.body.duplicate).toBe(false);
    expect(again.body).toMatchObject({ duplicate: true, number: first.body.number });
    expect(await h.prisma.payment.count({ where: { receivableId: id } })).toBe(1);
    await post(`/receivables/${id}/payments`, asAccountant, { ...body, amount: 1 }).expect(409);
  });

  it('never takes more than is owed, even from simultaneous requests', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        post(`/receivables/${id}/payments`, asAccountant, {
          amount: c.total,
          method: 'TRANSFER',
          idempotencyKey: key(),
        }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(4);
    const sum = await h.prisma.payment.aggregate({
      where: { receivableId: id },
      _sum: { amount: true },
    });
    expect(sum._sum.amount).toBe(c.total);
  });

  it('settles one key used twice at the same moment as one receipt', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    const body = { amount: 100_000, method: 'CASH', idempotencyKey: key() };
    const two = await Promise.all([
      post(`/receivables/${id}/payments`, asAccountant, body),
      post(`/receivables/${id}/payments`, asAccountant, body),
    ]);
    expect(two.map((r) => r.status)).toEqual([200, 200]);
    expect(await h.prisma.payment.count({ where: { receivableId: id } })).toBe(1);
  });

  it('cannot be changed or deleted, even directly in the database', async () => {
    const c = await confirmed();
    const res = await post(`/receivables/${c.receivables[0]!.id}/payments`, asAccountant, {
      amount: 1000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    await expect(
      h.prisma.payment.update({ where: { id: res.body.id }, data: { amount: 5 } }),
    ).rejects.toThrow(/append-only/);
    await expect(h.prisma.payment.delete({ where: { id: res.body.id } })).rejects.toThrow(
      /append-only/,
    );
  });

  it('leaves refunds to managers, with a reason, up to what was paid', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    await post(`/receivables/${id}/payments`, asAccountant, {
      amount: 600_000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    const refund = { amount: 200_000, method: 'CASH', reason: 'Nghỉ học', idempotencyKey: key() };
    await post(`/receivables/${id}/refunds`, asAccountant, refund).expect(403);
    await post(`/receivables/${id}/refunds`, asManager, { ...refund, reason: '' }).expect(400);
    await post(`/receivables/${id}/refunds`, asManager, {
      ...refund,
      amount: 700_000,
      idempotencyKey: key(),
    }).expect(409);
    await post(`/receivables/${id}/refunds`, asManager, refund).expect(200);
    const view = (await get(`/contracts/${c.id}`, asAccountant)).body;
    expect(view.receivables[0].paid).toBe(400_000);
    expect(view.receivables[0].payments.map((p: { kind: string }) => p.kind)).toEqual([
      'PAYMENT',
      'REFUND',
    ]);
  });

  it('cancels a paid contract only after everything is refunded', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    await post(`/receivables/${id}/payments`, asAccountant, {
      amount: 300_000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    const cancel = { version: c.version, reason: 'Hủy theo yêu cầu' };
    await post(`/contracts/${c.id}/cancel`, asAccountant, cancel).expect(409);
    await post(`/receivables/${id}/refunds`, asManager, {
      amount: 300_000,
      method: 'CASH',
      reason: 'Hủy',
      idempotencyKey: key(),
    }).expect(200);
    await post(`/contracts/${c.id}/cancel`, asAccountant, cancel).expect(200);
    await post(`/receivables/${id}/payments`, asAccountant, {
      amount: 1000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(409);
  });
});

describe('debt', () => {
  it('lists overdue amounts and never changes the enrolment', async () => {
    const enrollmentId = await enrolment();
    const created = (await draft(enrollmentId).expect(201)).body;
    await post(`/contracts/${created.id}/confirm`, asAccountant, confirmBody(created)).expect(200);
    const list = await get(`/receivables?status=OVERDUE&branchId=${north.id}`, asAccountant).expect(
      200,
    );
    const mine = list.body.items.find((r: { contractId: string }) => r.contractId === created.id);
    expect(mine).toMatchObject({ status: 'OVERDUE', amount: 1_000_000, paid: 0 });
    expect(list.body.overdue).toBeGreaterThanOrEqual(1_000_000);
    const row = await h.prisma.enrollment.findUniqueOrThrow({ where: { id: enrollmentId } });
    expect(row.status).not.toBe('DROPPED'); // debt does not lock the student out
  });
});

describe('reports and access', () => {
  it('adds up money by branch and shows it on the dashboard as signed vs collected', async () => {
    const c = await confirmed();
    await post(`/receivables/${c.receivables[0]!.id}/payments`, asAccountant, {
      amount: 250_000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    const today = iso(0);
    const report = (
      await get(
        `/reports/finance?branchId=${north.id}&from=${today}&to=${today}`,
        asAccountant,
      ).expect(200)
    ).body;
    expect(report.totals.contracted).toBeGreaterThanOrEqual(1_000_000);
    expect(report.totals.collected).toBeGreaterThanOrEqual(250_000);
    expect(report.byBranch).toHaveLength(1);
    const board = (
      await get(
        `/reports/dashboard?branchId=${north.id}&from=${today}&to=${today}`,
        asAdmin,
      ).expect(200)
    ).body;
    expect(board.revenue).toEqual({
      contracted: report.totals.contracted,
      collected: report.totals.collected - report.totals.refunded,
    });
  });

  it('keeps other branches and other roles out', async () => {
    const c = await confirmed();
    await get(`/contracts/${c.id}`, asSouthAccountant).expect(404);
    await get(`/contracts/${c.id}`, asTeacher).expect(403);
    await get(`/receivables?branchId=${north.id}`, asSouthAccountant).expect(404);
    await post(`/receivables/${c.receivables[0]!.id}/payments`, asSouthAccountant, {
      amount: 1000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(404);
    await get('/reports/finance', asTeacher).expect(403);
  });
});
