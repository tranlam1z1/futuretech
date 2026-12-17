import { runReminders } from '@futuretech/backend-core';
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
  const user = await createUser(h, { grants: [{ role: 'ACCOUNTANT', branchId }] });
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
      capacity: 60,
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

type Due = { id: string; contractId: string; status: string; amount: number; paid: number };
/** Every page of the debt list, so a test finds its row however much older debt there is. */
async function allDue(query: string): Promise<Due[]> {
  const items: Due[] = [];
  for (let page = 1; ; page += 1) {
    const res = await get(`/receivables?${query}&pageSize=100&page=${page}`, asAccountant).expect(
      200,
    );
    items.push(...res.body.items);
    if (items.length >= res.body.total || res.body.items.length === 0) return items;
  }
}

beforeAll(async () => {
  h = await startApp();
  const branch = (name: string) =>
    h.prisma.branch.create({ data: { code: `B-${tag()}`.toUpperCase(), name } });
  [north, south] = await Promise.all([branch('Bắc'), branch('Nam')]);
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }] }));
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

  it('still suggests a discount on its last valid day in Vietnam', async () => {
    const vnToday = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
    const lastDay = (
      await post('/discounts', asAdmin, {
        code: `EB${tag()}`,
        name: 'Đăng ký sớm',
        kind: 'EARLY',
        type: 'PERCENT',
        value: 5,
        validFrom: '2020-01-01',
        validTo: vnToday,
        active: true,
      }).expect(201)
    ).body;
    // The class opens in 500 days, so an early-bird discount applies.
    const res = await get(`/discount-hints/${await enrolment()}`, asAccountant).expect(200);
    expect(res.body.items.map((i: { discountId: string }) => i.discountId)).toContain(lastDay.id);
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

  it('suggests a refund by the D-065 policy, to managers only', async () => {
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    await post(`/receivables/${id}/payments`, asAccountant, {
      amount: 600_000,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    await get(`/receivables/${id}/refund-quote`, asAccountant).expect(403);
    // The class starts in the future: no session used, everything paid comes back.
    const quote = await get(`/receivables/${id}/refund-quote`, asManager).expect(200);
    expect(quote.body).toMatchObject({
      contractId: c.id,
      paid: 600_000,
      rule: 'NOT_STARTED',
      amount: 600_000,
      sessionsUsed: 0,
    });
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
    const rows = await allDue(`status=OVERDUE&branchId=${north.id}`);
    const mine = rows.find((r) => r.contractId === created.id);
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

  it('moves every total by exactly the money of one contract', async () => {
    const read = async () =>
      (await get(`/reports/finance?branchId=${north.id}`, asAccountant).expect(200)).body;
    const debt = async () =>
      (await get(`/receivables?branchId=${north.id}`, asAccountant).expect(200)).body;
    const [before, debtBefore] = [await read(), await debt()];
    const c = await confirmed();
    const id = c.receivables[0]!.id;
    const move = (kind: string, amount: number, extra: object = {}) =>
      post(`/receivables/${id}/${kind}`, asAdmin, {
        amount,
        method: 'CASH',
        idempotencyKey: key(),
        ...extra,
      }).expect(200);
    await move('payments', 250_000);
    await move('refunds', 50_000, { reason: 'Thu nhầm' });
    const [after, debtAfter] = [await read(), await debt()];
    const delta = (pick: (r: typeof after) => number) => pick(after) - pick(before);
    expect(delta((r) => r.totals.contracted)).toBe(1_000_000);
    expect(delta((r) => r.totals.collected)).toBe(250_000);
    expect(delta((r) => r.totals.refunded)).toBe(50_000);
    expect(delta((r) => r.totals.outstanding)).toBe(800_000);
    expect(delta((r) => r.totals.overdue)).toBe(800_000);
    expect(delta((r) => r.byCourse[0].contracted)).toBe(1_000_000);
    expect(debtAfter.outstanding - debtBefore.outstanding).toBe(800_000);
    expect(debtAfter.overdue - debtBefore.overdue).toBe(800_000);
  });

  it('filters the debt list by each status', async () => {
    for (const status of ['OPEN', 'PARTIAL', 'PAID', 'OVERDUE']) {
      const rows = await allDue(`branchId=${north.id}&status=${status}`);
      expect(rows.filter((r) => r.status !== status)).toEqual([]);
    }
    const c = await confirmed(2);
    const later = c.receivables[1]!.id;
    const has = async (status: string) =>
      (await allDue(`branchId=${north.id}&status=${status}`)).some((r) => r.id === later);
    expect(await has('OPEN')).toBe(true);
    const pay = (amount: number) =>
      post(`/receivables/${later}/payments`, asAccountant, {
        amount,
        method: 'CASH',
        idempotencyKey: key(),
      }).expect(200);
    await pay(1000);
    expect(await has('PARTIAL')).toBe(true);
    await pay(c.receivables[1]!.amount - 1000);
    expect(await has('PAID')).toBe(true);
  });

  it('pages contracts newest first', async () => {
    const older = await confirmed();
    const newer = await confirmed();
    const page = async (n: number) =>
      (await get(`/contracts?branchId=${north.id}&pageSize=1&page=${n}`, asAccountant).expect(200))
        .body;
    const [first, second] = [await page(1), await page(2)];
    expect(first).toMatchObject({ page: 1, pageSize: 1 });
    expect(first.total).toBeGreaterThanOrEqual(2);
    expect([first.items[0].id, second.items[0].id]).toEqual([newer.id, older.id]);
    await get('/contracts?pageSize=101', asAccountant).expect(400);
    for (const path of ['contracts', 'receivables']) {
      await get(`/${path}?pageSize=100&page=${Number.MAX_SAFE_INTEGER}`, asAccountant).expect(200);
    }
  });

  it('finds contracts and debt by student name or contract number, within the branch', async () => {
    const c = await confirmed();
    const view = (await get(`/contracts/${c.id}`, asAccountant).expect(200)).body;
    const by = async (path: string, search: string, cookie = asAccountant) =>
      (await get(`/${path}?search=${encodeURIComponent(search)}`, cookie).expect(200)).body;
    for (const search of [view.studentName.toLowerCase(), String(view.number)]) {
      const contracts = await by('contracts', search);
      expect(contracts.items.map((r: { id: string }) => r.id)).toContain(c.id);
      const debt = await by('receivables', search);
      expect(debt.items.map((r: Due) => r.contractId)).toContain(c.id);
    }
    // The totals follow the search, and wildcards are plain characters.
    expect((await by('receivables', view.studentName)).outstanding).toBe(c.total);
    for (const path of ['contracts', 'receivables']) {
      expect((await by(path, '%')).total).toBe(0);
      expect((await by(path, view.studentName, asSouthAccountant)).total).toBe(0);
    }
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

describe('review findings', () => {
  const pay = (id: string, extra: object = {}) =>
    post(`/receivables/${id}/payments`, asAccountant, {
      amount: 1000,
      method: 'CASH',
      idempotencyKey: key(),
      ...extra,
    });

  it('never leaves money on a contract cancelled at the same moment', async () => {
    for (let i = 0; i < 8; i += 1) {
      const c = await confirmed();
      const [paid, cancelled] = await Promise.all([
        pay(c.receivables[0]!.id),
        post(`/contracts/${c.id}/cancel`, asAccountant, { version: c.version, reason: 'Hủy thử' }),
      ]);
      expect([paid.status, cancelled.status].sort()).toEqual([200, 409]);
    }
  });

  it('pages through a thousand older debts without losing the new one', async () => {
    const old = await confirmed();
    await h.prisma.receivable.createMany({
      data: Array.from({ length: 1000 }, (_, n) => ({
        contractId: old.id,
        branchId: north.id,
        seq: n + 2,
        dueDate: new Date('2000-01-01T00:00:00Z'),
        amount: 1,
      })),
    });
    const fresh = await confirmed();
    const list = await get(`/receivables?branchId=${north.id}`, asAccountant).expect(200);
    expect(list.body.items).toHaveLength(20);
    expect(list.body.total).toBeGreaterThan(1000);
    // The sums cover the whole filtered list, not the page.
    expect(list.body.outstanding).toBeGreaterThanOrEqual(1_000_000 + 1000);
    const ids = (await allDue(`branchId=${north.id}`)).map((r) => r.id);
    expect(ids).toContain(fresh.receivables[0]!.id);
    expect(new Set(ids).size).toBe(ids.length);
    await h.prisma.receivable.deleteMany({ where: { contractId: old.id, seq: { gt: 1 } } });
  });

  it('dates a receipt on the server, whatever the client says', async () => {
    const c = await confirmed();
    const res = await pay(c.receivables[0]!.id, { receivedAt: '2001-01-01T00:00:00.000Z' }).expect(
      200,
    );
    expect(res.body.receivedAt.slice(0, 4)).not.toBe('2001');
  });

  it('refuses a key reused with another reference', async () => {
    const c = await confirmed();
    const body = { idempotencyKey: key(), reference: 'A' };
    await pay(c.receivables[0]!.id, body).expect(200);
    await pay(c.receivables[0]!.id, { ...body, reference: 'B' }).expect(409);
  });

  it('refuses dates that do not exist', async () => {
    const created = (await draft(await enrolment()).expect(201)).body;
    for (const dueDate of ['2027-02-31', '2027-13-01']) {
      await post(`/contracts/${created.id}/confirm`, asAccountant, {
        version: created.version,
        schedule: [{ dueDate, amount: created.total }],
      }).expect(400);
    }
    await get('/reports/finance?from=2026-02-31', asAccountant).expect(400);
  });

  it('refuses a total too large to store, and a course change on a price', async () => {
    const base = {
      branchId: north.id,
      courseId,
      name: 'Theo buổi',
      unit: 'SESSION',
      amount: 5_000_000,
      validFrom: '2020-01-01',
      validTo: null,
      active: true,
    };
    const plan = (await post('/fee-plans', asAccountant, base).expect(201)).body;
    await draft(await enrolment(), { feePlanId: plan.id, quantity: 500 }).expect(400);
    await put(`/fee-plans/${plan.id}`, asAccountant, {
      ...base,
      courseId: otherCourseId,
      version: plan.version,
    }).expect(409);
  });

  it('does not confirm a draft whose enrolment has ended', async () => {
    const enrollmentId = await enrolment();
    const created = (await draft(enrollmentId).expect(201)).body;
    await h.prisma.enrollment.update({ where: { id: enrollmentId }, data: { status: 'DROPPED' } });
    await post(`/contracts/${created.id}/confirm`, asAccountant, confirmBody(created)).expect(409);
  });
});

describe('changing branch', () => {
  it('moves what is still owed and leaves money received where it was', async () => {
    const c = await confirmed(2);
    const [first, second] = c.receivables as [(typeof c.receivables)[0], (typeof c.receivables)[0]];
    await post(`/receivables/${first.id}/payments`, asAccountant, {
      amount: first.amount,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    const { studentId } = await h.prisma.contract.findUniqueOrThrow({ where: { id: c.id } });
    const student = (await get(`/students/${studentId}`, asAdmin).expect(200)).body;
    await call(h, 'patch', `/students/${studentId}`, asAdmin)
      .send({
        name: student.name,
        birthDate: student.birthDate,
        branchId: south.id,
        active: true,
        version: student.version,
      })
      .expect(200);

    const branchOf = async (id: string) =>
      (await h.prisma.receivable.findUniqueOrThrow({ where: { id } })).branchId;
    await expect(branchOf(first.id)).resolves.toBe(north.id);
    await expect(branchOf(second.id)).resolves.toBe(south.id);
    await expect(
      h.prisma.contract.findUniqueOrThrow({ where: { id: c.id } }),
    ).resolves.toMatchObject({ branchId: south.id });
    const money = await h.prisma.payment.findFirstOrThrow({ where: { receivableId: first.id } });
    expect(money.branchId).toBe(north.id);
  });
});

describe('debt reminders (CRM-26)', () => {
  it('tell the family once that an instalment is overdue, and stop once it is paid', async () => {
    const c = await confirmed();
    const row = await h.prisma.contract.findUniqueOrThrow({ where: { id: c.id } });
    const account = await createUser(h);
    await h.prisma.student.update({ where: { id: row.studentId }, data: { userId: account.id } });
    const receivable = c.receivables[0]!;
    await runReminders(h.prisma);
    await runReminders(h.prisma);
    const late = await h.prisma.notification.findMany({
      where: { userId: account.id, dedupeKey: `debt:${receivable.id}:late:${row.studentId}` },
    });
    expect(late).toHaveLength(1);
    expect(late[0]?.title).toBe('Học phí quá hạn');

    const paid = await confirmed();
    const paidRow = await h.prisma.contract.findUniqueOrThrow({ where: { id: paid.id } });
    const other = await createUser(h);
    await h.prisma.student.update({ where: { id: paidRow.studentId }, data: { userId: other.id } });
    await post(`/receivables/${paid.receivables[0]!.id}/payments`, asAccountant, {
      amount: paid.total,
      method: 'CASH',
      idempotencyKey: key(),
    }).expect(200);
    await runReminders(h.prisma);
    expect(
      await h.prisma.notification.count({
        where: { userId: other.id, kind: 'REMINDER', dedupeKey: { startsWith: 'debt:' } },
      }),
    ).toBe(0);
  });
});

describe('revenue by consultant (CRM-39, B3 in D-065)', () => {
  it('credits the owner of the latest enrolling lead before the contract, and no one without a lead', async () => {
    const consultant = async () =>
      (await createUser(h, { grants: [{ role: 'ADMISSIONS', branchId: north.id }] })).id;
    const [first, latest] = [await consultant(), await consultant()];
    const linked = async (studentId: string, assigneeId: string, enrolledAt: Date) => {
      const lead = await h.prisma.lead.create({
        data: {
          branchId: north.id,
          parentName: 'Phụ huynh giả',
          phone: `+849${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
          source: 'WEBSITE',
          stage: 'ENROLLED',
          assigneeId,
          studentId,
          createdAt: new Date(enrolledAt.getTime() - DAY),
        },
      });
      await h.prisma.leadEvent.create({
        data: { leadId: lead.id, kind: 'ENROLLED', actorId: assigneeId, createdAt: enrolledAt },
      });
    };
    const pay = async (c: { total: number; receivables: { id: string }[] }) =>
      post(`/receivables/${c.receivables[0]!.id}/payments`, asAccountant, {
        amount: c.total,
        method: 'CASH',
        idempotencyKey: key(),
      }).expect(200);

    // A returning family: two leads point at the same child (B2b). The second came after the
    // contract, so the first consultant keeps it.
    const kept = await confirmed();
    const keptStudent = (await h.prisma.contract.findUniqueOrThrow({ where: { id: kept.id } }))
      .studentId;
    await linked(keptStudent, first, new Date(Date.now() - 10 * DAY));
    await linked(keptStudent, latest, new Date(Date.now() + DAY));
    await pay(kept);
    // Here the newer lead enrolled the child before the contract: it is credited.
    const moved = await confirmed();
    const movedStudent = (await h.prisma.contract.findUniqueOrThrow({ where: { id: moved.id } }))
      .studentId;
    await linked(movedStudent, first, new Date(Date.now() - 10 * DAY));
    await linked(movedStudent, latest, new Date(Date.now() - 3_600_000));
    await pay(moved);
    // No lead at all: the money is not given to anybody.
    await pay(await confirmed());

    const today = iso(0);
    const res = await get(
      `/reports/consultants?branchId=${north.id}&from=${today}&to=${today}`,
      asAdmin,
    ).expect(200);
    const of = (id: string) =>
      res.body.items.find((i: { userId: string | null }) => i.userId === id);
    expect(of(first)?.revenue).toBe(1_000_000);
    expect(of(latest)?.revenue).toBe(1_000_000);
    expect(
      res.body.items.find((i: { userId: string | null }) => i.userId === null)?.revenue ?? 0,
    ).toBe(0);
    expect(await h.prisma.lead.count({ where: { studentId: movedStudent } })).toBe(2);
  });
});
