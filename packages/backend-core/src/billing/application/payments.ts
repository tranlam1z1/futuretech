import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { receivableStatus, vnToday } from '../domain/money.js';
import {
  conflict,
  day,
  findReceivable,
  inScope,
  isUnique,
  lockContractOfReceivable,
  netPaid,
  notFound,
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

export async function listReceivables(
  ctx: IdentityContext,
  actor: Actor,
  filter: { status?: 'OPEN' | 'PARTIAL' | 'PAID' | 'OVERDUE'; branchId?: string },
) {
  const scope = requireScope(actor, 'finance:read');
  if (filter.branchId && !reaches(scope, filter.branchId)) throw notFound();
  // shortcut: every confirmed instalment is read and the status filtered here, because status is
  // derived from payments. Move to SQL and paginate when this list gets slow.
  const rows = await ctx.prisma.receivable.findMany({
    where: { branchId: filter.branchId ?? inScope(scope), contract: { status: 'CONFIRMED' } },
    include: {
      contract: { include: { enrollment: { include: { student: { select: { name: true } } } } } },
    },
    orderBy: [{ dueDate: 'asc' }, { contract: { number: 'asc' } }],
  });
  const net = await netPaid(
    ctx.prisma,
    rows.map((r) => r.id),
  );
  const classes = await ctx.prisma.schoolClass.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.contract.classId))] } },
    select: { id: true, name: true },
  });
  const classNames = new Map(classes.map((c) => [c.id, c.name]));
  const today = vnToday();
  const items = rows
    .map((r) => {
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
    })
    .filter((r) => !filter.status || r.status === filter.status);
  return {
    items,
    outstanding: items.reduce((sum, r) => sum + Math.max(r.amount - r.paid, 0), 0),
    overdue: items
      .filter((r) => r.status === 'OVERDUE')
      .reduce((sum, r) => sum + r.amount - r.paid, 0),
  };
}
