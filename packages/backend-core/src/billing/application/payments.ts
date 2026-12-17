import { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging, requireScope } from '../../identity/application/users.js';
import { type ReceivableStatus, receivableStatus, vnToday } from '../domain/money.js';
import { refundQuote } from '../domain/refund.js';
import {
  balances,
  conflict,
  day,
  findReceivable,
  inScope,
  isUnique,
  lockContractOfReceivable,
  netPaid,
  notFound,
  owedColumns,
  reaches,
  type Tx,
} from './access.js';

export interface PaymentInput {
  amount: number;
  method: 'CASH' | 'TRANSFER' | 'OTHER';
  reference?: string;
  idempotencyKey: string;
}

const view = (p: {
  id: string;
  number: number;
  receivableId: string;
  kind: 'PAYMENT' | 'REFUND';
  amount: number;
  method: 'CASH' | 'TRANSFER' | 'OTHER';
  reference: string | null;
  reason: string | null;
  receivedAt: Date;
}) => ({
  id: p.id,
  number: p.number,
  receivableId: p.receivableId,
  kind: p.kind,
  amount: p.amount,
  method: p.method,
  reference: p.reference,
  reason: p.reason,
  receivedAt: p.receivedAt.toISOString(),
});

type Entry = PaymentInput & { kind: 'PAYMENT' | 'REFUND'; reason?: string };

/** The same key with the same content is the same receipt; the same key with other content is a mistake. */
async function existing(tx: Tx, receivableId: string, entry: Entry) {
  const found = await tx.payment.findUnique({ where: { idempotencyKey: entry.idempotencyKey } });
  if (!found) return null;
  const same =
    found.receivableId === receivableId &&
    found.kind === entry.kind &&
    found.amount === entry.amount &&
    found.method === entry.method &&
    found.reference === (entry.reference?.trim() || null) &&
    found.reason === (entry.reason ?? null);
  if (!same) {
    throw conflict('IDEMPOTENCY_CONFLICT', 'Mã giao dịch này đã dùng cho một phiếu khác');
  }
  return { ...view(found), duplicate: true as const };
}

async function record(
  ctx: IdentityContext,
  actor: Actor,
  receivableId: string,
  entry: Entry,
  meta: RequestMeta,
) {
  const permission = entry.kind === 'PAYMENT' ? 'finance:manage' : 'finance:refund';
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      // One writer per contract, so two receipts at once cannot overshoot the amount due.
      await lockContractOfReceivable(tx, receivableId);
      const row = await findReceivable(tx, actor, receivableId, permission);
      const again = await existing(tx, receivableId, entry);
      if (again) return again;
      if (row.contract.status !== 'CONFIRMED') {
        throw conflict('NOT_CONFIRMED', 'Chỉ thu tiền cho hợp đồng đã xác nhận');
      }
      const paid = (await netPaid(tx, [receivableId])).get(receivableId) ?? 0;
      if (entry.kind === 'PAYMENT' && paid + entry.amount > row.amount) {
        throw conflict('OVERPAYMENT', `Chỉ còn phải thu ${row.amount - paid} đồng ở đợt này`);
      }
      if (entry.kind === 'REFUND' && entry.amount > paid) {
        throw conflict('REFUND_TOO_LARGE', `Chỉ có thể hoàn tối đa ${paid} đồng`);
      }
      const created = await tx.payment.create({
        data: {
          receivableId,
          branchId: row.branchId,
          kind: entry.kind,
          amount: entry.amount,
          method: entry.method,
          reference: entry.reference?.trim() || null,
          reason: entry.reason ?? null,
          idempotencyKey: entry.idempotencyKey,
          receivedAt: new Date(),
          createdBy: actor.userId,
        },
      });
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: entry.kind === 'PAYMENT' ? 'payment.recorded' : 'payment.refunded',
        objectType: 'payment',
        objectId: created.id,
        branchId: row.branchId,
        data: { amount: entry.amount, receipt: created.number },
      });
      return { ...view(created), duplicate: false as const };
    });
  } catch (error) {
    // Two instalments racing for one key: the database settles it.
    if (isUnique(error)) {
      throw conflict('IDEMPOTENCY_CONFLICT', 'Mã giao dịch này đã dùng cho một phiếu khác');
    }
    throw error;
  }
}

export const recordPayment = (
  ctx: IdentityContext,
  actor: Actor,
  receivableId: string,
  input: PaymentInput,
  meta: RequestMeta,
) => record(ctx, actor, receivableId, { ...input, kind: 'PAYMENT' }, meta);

export const recordRefund = (
  ctx: IdentityContext,
  actor: Actor,
  receivableId: string,
  input: PaymentInput & { reason: string },
  meta: RequestMeta,
) => record(ctx, actor, receivableId, { ...input, kind: 'REFUND' }, meta);

/** The same rules as `receivableStatus`, over the columns of `balances`. */
function statusFilter(status: ReceivableStatus, today: string): Prisma.Sql {
  const late = Prisma.sql`due_date < ${today}::date`;
  return {
    PAID: Prisma.sql`paid >= amount`,
    OVERDUE: Prisma.sql`paid < amount AND ${late}`,
    PARTIAL: Prisma.sql`paid < amount AND paid > 0 AND NOT ${late}`,
    OPEN: Prisma.sql`paid < amount AND paid <= 0 AND NOT ${late}`,
  }[status];
}

export async function listReceivables(
  ctx: IdentityContext,
  actor: Actor,
  filter: Page & { status?: ReceivableStatus; branchId?: string; search?: string },
) {
  const scope = requireScope(actor, 'finance:read');
  if (filter.branchId && !reaches(scope, filter.branchId)) throw notFound();
  const branches = filter.branchId ? { in: [filter.branchId] } : inScope(scope);
  const today = vnToday();
  // strpos, not LIKE: what was typed is never a pattern.
  const searched = filter.search
    ? Prisma.sql`contract_number IN (SELECT c.number FROM contracts c
        JOIN enrollments e ON e.id = c.enrollment_id JOIN students s ON s.id = e.student_id
        WHERE strpos(lower(s.name), lower(${filter.search})) > 0
          OR c.number::text = ${filter.search})`
    : Prisma.sql`TRUE`;
  const matching = Prisma.sql`(${balances(branches)}) b
    WHERE ${filter.status ? statusFilter(filter.status, today) : Prisma.sql`TRUE`}
      AND ${searched}`;
  const { skip, take } = paging(filter);
  // Status is derived from payments, so the database filters, counts and adds up.
  const { sums, found, net } = await ctx.prisma.$transaction(
    async (tx) => {
      const [sums] = await tx.$queryRaw<{ total: number; outstanding: number; overdue: number }[]>`
      SELECT COUNT(*)::int AS total, ${owedColumns(today)} FROM ${matching}`;
      const ids = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM ${matching}
      ORDER BY due_date, contract_number, seq LIMIT ${take} OFFSET ${skip}`;
      const found = await tx.receivable.findMany({
        where: { id: { in: ids.map((r) => r.id) } },
        include: {
          contract: {
            include: { enrollment: { include: { student: { select: { name: true } } } } },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { contract: { number: 'asc' } }, { seq: 'asc' }],
      });
      const net = await netPaid(
        tx,
        found.map((r) => r.id),
      );
      return { sums, found, net };
    },
    { isolationLevel: 'RepeatableRead' },
  );
  const classes = await ctx.prisma.schoolClass.findMany({
    where: { id: { in: [...new Set(found.map((r) => r.contract.classId))] } },
    select: { id: true, name: true },
  });
  const classNames = new Map(classes.map((c) => [c.id, c.name]));
  const items = found.map((r) => {
    const paid = net.get(r.id) ?? 0;
    return {
      id: r.id,
      contractId: r.contractId,
      contractNumber: r.contract.number,
      studentName: r.contract.enrollment.student.name,
      className: classNames.get(r.contract.classId) ?? '',
      branchId: r.branchId,
      seq: r.seq,
      dueDate: day(r.dueDate),
      amount: r.amount,
      paid,
      status: receivableStatus(r.amount, paid, day(r.dueDate), today),
    };
  });
  return {
    items,
    page: filter.page,
    pageSize: filter.pageSize,
    total: sums!.total,
    outstanding: sums!.outstanding,
    overdue: sums!.overdue,
  };
}

/**
 * What the refund policy (D-065) suggests for the whole contract of this instalment. Sessions of
 * a per-session contract are the number bought; of a per-course one, the class's sessions from
 * the enrolment on. Used: those that have started, up to the day the enrolment ended.
 */
export async function refundQuoteFor(ctx: IdentityContext, actor: Actor, receivableId: string) {
  const row = await findReceivable(ctx.prisma, actor, receivableId, 'finance:refund');
  const contract = row.contract;
  const [enrollment, receivables] = await Promise.all([
    ctx.prisma.enrollment.findUniqueOrThrow({ where: { id: contract.enrollmentId } }),
    ctx.prisma.receivable.findMany({ where: { contractId: contract.id }, select: { id: true } }),
  ]);
  const paidBy = await netPaid(
    ctx.prisma,
    receivables.map((r) => r.id),
  );
  const paid = [...paidBy.values()].reduce((a, b) => a + b, 0);
  const sessions = { classId: contract.classId, status: { not: 'CANCELLED' as const } };
  const until = new Date(Math.min(Date.now(), enrollment.endedAt?.getTime() ?? Infinity));
  const [scheduled, used] = await Promise.all([
    contract.unit === 'COURSE'
      ? ctx.prisma.classSession.count({
          where: { ...sessions, startsAt: { gte: enrollment.startedAt } },
        })
      : Promise.resolve(contract.quantity),
    ctx.prisma.classSession.count({
      where: { ...sessions, startsAt: { gte: enrollment.startedAt, lte: until } },
    }),
  ]);
  return {
    contractId: contract.id,
    paid,
    ...refundQuote({ total: contract.total, paid, sessionsBought: scheduled, sessionsUsed: used }),
  };
}
