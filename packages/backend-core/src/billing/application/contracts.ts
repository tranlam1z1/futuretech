import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging, requireScope } from '../../identity/application/users.js';
import {
  type Instalment,
  receivableStatus,
  scheduleProblem,
  totalsOf,
  vnToday,
} from '../domain/money.js';
import {
  conflict,
  day,
  findContract,
  inScope,
  invalid,
  isUnique,
  lockContract,
  netPaid,
  notFound,
  reaches,
} from './access.js';

/** Money columns are 32-bit integers. */
const MAX_DONG = 2_000_000_000;
const ended = (status: string) => status === 'DROPPED' || status === 'TRANSFERRED';
const stale = () => conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');

export interface ContractDraft {
  enrollmentId: string;
  feePlanId: string;
  quantity: number;
  discountId?: string | null;
}

const include = {
  enrollment: { include: { student: { select: { id: true, name: true, number: true } } } },
  receivables: { orderBy: { seq: 'asc' }, include: { payments: { orderBy: { number: 'asc' } } } },
} satisfies Prisma.ContractInclude;
type Row = Prisma.ContractGetPayload<{ include: typeof include }>;

const paidOf = (payments: Row['receivables'][number]['payments']) =>
  payments.reduce((sum, p) => sum + (p.kind === 'PAYMENT' ? p.amount : -p.amount), 0);

function view(c: Row, className: string, today = vnToday()) {
  return {
    id: c.id,
    number: c.number,
    status: c.status,
    studentId: c.studentId,
    studentName: c.enrollment.student.name,
    classId: c.classId,
    className,
    branchId: c.branchId,
    planName: c.planName,
    unit: c.unit,
    unitAmount: c.unitAmount,
    quantity: c.quantity,
    discountName: c.discountName,
    discountAmount: c.discountAmount,
    listAmount: c.listAmount,
    total: c.total,
    signerName: c.signerName,
    confirmedAt: c.confirmedAt?.toISOString() ?? null,
    cancelReason: c.cancelReason,
    version: c.version,
    receivables: c.receivables.map((r) => {
      const paid = paidOf(r.payments);
      return {
        id: r.id,
        seq: r.seq,
        dueDate: day(r.dueDate),
        amount: r.amount,
        paid,
        status: receivableStatus(r.amount, paid, day(r.dueDate), today),
        payments: r.payments.map((p) => ({
          id: p.id,
          number: p.number,
          kind: p.kind,
          amount: p.amount,
          method: p.method,
          reference: p.reference,
          reason: p.reason,
          receivedAt: p.receivedAt.toISOString(),
        })),
      };
    }),
  };
}

async function load(db: Db, id: string) {
  const row = await db.contract.findUniqueOrThrow({ where: { id }, include });
  const klass = await db.schoolClass.findUniqueOrThrow({
    where: { id: row.classId },
    select: { name: true },
  });
  return view(row, klass.name);
}

export async function createContract(
  ctx: IdentityContext,
  actor: Actor,
  input: ContractDraft,
  meta: RequestMeta,
) {
  const scope = requireScope(actor, 'finance:manage');
  const today = new Date(`${vnToday()}T00:00:00Z`);
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      const enrollment = await tx.enrollment.findUnique({
        where: { id: input.enrollmentId },
        include: { class: true },
      });
      if (!enrollment || !reaches(scope, enrollment.class.branchId)) throw notFound();
      if (ended(enrollment.status)) {
        throw conflict('ENROLLMENT_ENDED', 'Ghi danh này đã kết thúc, không lập hợp đồng được');
      }
      const live = await tx.contract.findFirst({
        where: { enrollmentId: enrollment.id, status: { not: 'CANCELLED' } },
      });
      if (live) throw conflict('CONTRACT_EXISTS', 'Ghi danh này đã có hợp đồng');

      const plan = await tx.feePlan.findFirst({
        where: {
          id: input.feePlanId,
          active: true,
          courseId: enrollment.class.courseId,
          validFrom: { lte: today },
          OR: [{ validTo: null }, { validTo: { gte: today } }],
          AND: [{ OR: [{ branchId: null }, { branchId: enrollment.class.branchId }] }],
        },
      });
      if (!plan)
        throw invalid('INVALID_PLAN', 'Gói học phí không áp dụng được cho lớp này hôm nay');
      const quantity = plan.unit === 'COURSE' ? 1 : input.quantity;
      if (quantity < 1) throw invalid('INVALID_QUANTITY', 'Số buổi phải từ 1');

      const discount = input.discountId
        ? await tx.discount.findFirst({
            where: {
              id: input.discountId,
              active: true,
              validFrom: { lte: today },
              OR: [{ validTo: null }, { validTo: { gte: today } }],
            },
          })
        : null;
      if (input.discountId && !discount) {
        throw invalid('INVALID_DISCOUNT', 'Ưu đãi không còn hiệu lực');
      }
      if (plan.amount * quantity > MAX_DONG) throw invalid('INVALID_AMOUNT', 'Số tiền quá lớn');
      const totals = totalsOf(plan.amount, quantity, discount ?? undefined);
      const row = await tx.contract.create({
        data: {
          enrollmentId: enrollment.id,
          studentId: enrollment.studentId,
          classId: enrollment.classId,
          branchId: enrollment.class.branchId,
          feePlanId: plan.id,
          planName: plan.name,
          unit: plan.unit,
          unitAmount: plan.amount,
          quantity,
          discountId: discount?.id ?? null,
          discountName: discount ? `${discount.code} ${discount.name}` : null,
          ...totals,
          createdBy: actor.userId,
        },
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: 'contract.created',
        objectType: 'contract',
        objectId: row.id,
        branchId: row.branchId,
        data: { total: row.total },
      });
      return load(tx, row.id);
    });
  } catch (error) {
    if (isUnique(error)) throw conflict('CONTRACT_EXISTS', 'Ghi danh này đã có hợp đồng');
    throw error;
  }
}

export async function confirmContract(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { version: number; signerName?: string; schedule: Instalment[] },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await lockContract(tx, id);
    const contract = await findContract(tx, actor, id, 'finance:manage');
    if (contract.version !== input.version) throw stale();
    if (contract.status !== 'DRAFT') {
      throw conflict('NOT_DRAFT', 'Chỉ xác nhận được hợp đồng nháp');
    }
    // Locked, so the enrolment cannot be ended between this check and the confirmation.
    await tx.$queryRaw`SELECT id FROM enrollments WHERE id = ${contract.enrollmentId}::uuid FOR UPDATE`;
    const enrollment = await tx.enrollment.findUniqueOrThrow({
      where: { id: contract.enrollmentId },
    });
    if (ended(enrollment.status)) {
      throw conflict('ENROLLMENT_ENDED', 'Ghi danh này đã kết thúc, không xác nhận được');
    }
    const problem = scheduleProblem(contract.total, input.schedule);
    if (problem) throw invalid('INVALID_SCHEDULE', problem);
    await tx.receivable.createMany({
      data: input.schedule.map((i, n) => ({
        contractId: id,
        branchId: contract.branchId,
        seq: n + 1,
        dueDate: new Date(`${i.dueDate}T00:00:00Z`),
        amount: i.amount,
      })),
    });
    await tx.contract.update({
      where: { id },
      data: {
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        confirmedBy: actor.userId,
        signerName: input.signerName?.trim() || null,
        version: { increment: 1 },
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'contract.confirmed',
      objectType: 'contract',
      objectId: id,
      branchId: contract.branchId,
      data: { total: contract.total, instalments: input.schedule.length },
    });
    return load(tx, id);
  });
}

export async function cancelContract(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: { version: number; reason: string },
  meta: RequestMeta,
) {
  return ctx.prisma.$transaction(async (tx) => {
    await lockContract(tx, id);
    const contract = await findContract(tx, actor, id, 'finance:manage');
    if (contract.version !== input.version) throw stale();
    if (contract.status === 'CANCELLED') throw conflict('NOT_OPEN', 'Hợp đồng đã hủy');
    const receivables = await tx.receivable.findMany({
      where: { contractId: id },
      select: { id: true },
    });
    const net = await netPaid(
      tx,
      receivables.map((r) => r.id),
    );
    if ([...net.values()].some((n) => n !== 0)) {
      throw conflict('HAS_PAYMENTS', 'Hợp đồng đã có tiền thu. Hoàn phí hết trước khi hủy.');
    }
    await tx.contract.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelReason: input.reason,
        version: { increment: 1 },
      },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'contract.cancelled',
      objectType: 'contract',
      objectId: id,
      branchId: contract.branchId,
    });
    return load(tx, id);
  });
}

export async function getContract(ctx: IdentityContext, actor: Actor, id: string) {
  await findContract(ctx.prisma, actor, id, 'finance:read');
  return load(ctx.prisma, id);
}

/** By student name, or by contract number when the text is one. */
const matches = (search: string): Prisma.ContractWhereInput[] => [
  // Prisma leaves % and _ as wildcards in `contains`.
  {
    enrollment: {
      student: { name: { contains: search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } },
    },
  },
  ...(/^\d{1,9}$/.test(search) ? [{ number: Number(search) }] : []),
];

export async function listContracts(
  ctx: IdentityContext,
  actor: Actor,
  filter: Page & {
    status?: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
    classId?: string;
    branchId?: string;
    search?: string;
  },
) {
  const scope = requireScope(actor, 'finance:read');
  if (filter.branchId && !reaches(scope, filter.branchId)) throw notFound();
  const where: Prisma.ContractWhereInput = {
    branchId: filter.branchId ?? inScope(scope),
    status: filter.status,
    classId: filter.classId,
    OR: filter.search ? matches(filter.search) : undefined,
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.contract.findMany({
      where,
      include,
      orderBy: { number: 'desc' },
      ...paging(filter),
    }),
    ctx.prisma.contract.count({ where }),
  ]);
  const classes = await ctx.prisma.schoolClass.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.classId))] } },
    select: { id: true, name: true },
  });
  const names = new Map(classes.map((c) => [c.id, c.name]));
  return {
    items: rows.map((r) => view(r, names.get(r.classId) ?? '')),
    total,
    page: filter.page,
    pageSize: filter.pageSize,
  };
}
