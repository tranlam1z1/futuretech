import type { KpiTargetInput, ReconcileInput, ReconcileResult } from '@futuretech/contracts';
import { toCsv } from '../../integrations/domain/csv.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { vnDay } from '../../vn-day.js';

const DAY = 24 * 3600_000;
const scopeWhere = (scope: 'all' | string[]) =>
  scope === 'all' ? {} : { branchId: { in: scope } };

/** A month of the Vietnam calendar as instants. */
function monthRange(month: string) {
  const [year, number] = month.split('-').map(Number) as [number, number];
  return {
    gte: new Date(Date.UTC(year, number - 1, 1) - 7 * 3600_000),
    lt: new Date(Date.UTC(year, number, 1) - 7 * 3600_000),
  };
}

/** Compares a bank statement with the transfers recorded in the last 90 days. Writes nothing. */
export async function reconcile(
  ctx: IdentityContext,
  actor: Actor,
  input: ReconcileInput,
): Promise<ReconcileResult> {
  const scope = requireScope(actor, 'finance:manage');
  const payments = await ctx.prisma.payment.findMany({
    where: {
      ...scopeWhere(scope),
      method: 'TRANSFER',
      kind: 'PAYMENT',
      receivedAt: { gte: new Date(Date.now() - 90 * DAY) },
    },
    select: { number: true, reference: true, amount: true },
    orderBy: { receivedAt: 'desc' },
    take: 10_000,
  });
  const used = new Set<number>();
  const key = (value: string | null) => (value ?? '').replace(/\s+/g, '').toUpperCase();
  const lines = input.lines.map((line) => {
    const same = payments.filter(
      (p) => key(p.reference) !== '' && key(p.reference) === key(line.reference),
    );
    const exact = same.find((p) => p.amount === line.amount && !used.has(p.number));
    if (exact) {
      used.add(exact.number);
      return { ...line, result: 'MATCHED' as const, receipt: exact.number };
    }
    const other = same[0];
    if (!other) return { ...line, result: 'NOT_FOUND' as const, receipt: null };
    return {
      ...line,
      result: used.has(other.number) ? ('DUPLICATE' as const) : ('AMOUNT_DIFFERS' as const),
      receipt: other.number,
    };
  });
  return {
    lines,
    unmatched: payments
      .filter((p) => !used.has(p.number))
      .map((p) => ({ receipt: p.number, reference: p.reference, amount: p.amount })),
  };
}

/** Receipts of a month as CSV: the hand-over to accounting or an e-invoice tool. */
export async function exportPayments(
  ctx: IdentityContext,
  actor: Actor,
  month: string,
  meta: RequestMeta,
) {
  const scope = requireScope(actor, 'finance:manage');
  const rows = await ctx.prisma.payment.findMany({
    where: { ...scopeWhere(scope), receivedAt: monthRange(month) },
    include: { receivable: { include: { contract: true } } },
    orderBy: { number: 'asc' },
    take: 20_000,
  });
  const students = await ctx.prisma.student.findMany({
    where: { id: { in: rows.map((r) => r.receivable.contract.studentId) } },
    select: { id: true, name: true },
  });
  await recordAudit(ctx.prisma, meta, {
    actorId: actor.userId,
    action: 'finance.payments_exported',
    objectType: 'payment',
    objectId: month,
    data: { count: rows.length },
  });
  const header = ['Phiếu', 'Ngày', 'Hợp đồng', 'Học viên', 'Người ký', 'Loại'];
  header.push('Số tiền', 'Hình thức', 'Tham chiếu');
  return toCsv([
    header,
    ...rows.map((r) => [
      String(r.number),
      new Date(r.receivedAt.getTime() + 7 * 3600_000).toISOString().slice(0, 10),
      String(r.receivable.contract.number),
      students.find((s) => s.id === r.receivable.contract.studentId)?.name ?? '',
      r.receivable.contract.signerName ?? '',
      r.kind === 'PAYMENT' ? 'Thu' : 'Hoàn',
      String(r.amount),
      r.method,
      r.reference ?? '',
    ]),
  ]);
}

/** Which configured discounts seem to apply. A hint only: staff still choose. */
export async function discountHints(ctx: IdentityContext, actor: Actor, enrollmentId: string) {
  const scope = requireScope(actor, 'finance:manage');
  const enrollment = await ctx.prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: { class: true, student: { include: { guardians: true } } },
  });
  if (!enrollment || (scope !== 'all' && !scope.includes(enrollment.class.branchId))) {
    throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
  }
  const today = vnDay();
  const [discounts, siblings] = await Promise.all([
    ctx.prisma.discount.findMany({
      where: {
        active: true,
        validFrom: { lte: today },
        OR: [{ validTo: null }, { validTo: { gte: today } }],
      },
    }),
    ctx.prisma.student.count({
      where: {
        id: { not: enrollment.studentId },
        guardians: {
          some: {
            guardianId: { in: enrollment.student.guardians.map((g) => g.guardianId) },
            revokedAt: null,
          },
        },
        enrollments: { some: { status: 'ACTIVE' } },
      },
    }),
  ]);
  const early = enrollment.class.startDate.getTime() - today.getTime() > 14 * DAY;
  return {
    items: discounts.flatMap((d) => {
      const reason =
        d.kind === 'SIBLING' && siblings > 0
          ? 'Có anh chị em đang học'
          : d.kind === 'EARLY' && early
            ? 'Đăng ký trước khai giảng hơn 14 ngày'
            : null;
      return reason ? [{ discountId: d.id, name: d.name, reason }] : [];
    }),
  };
}

export async function kpiReport(ctx: IdentityContext, actor: Actor, month: string) {
  const scope = requireScope(actor, 'reports:read');
  const range = monthRange(month);
  const branches = await ctx.prisma.branch.findMany({
    where: { active: true, ...(scope === 'all' ? {} : { id: { in: scope } }) },
    orderBy: { name: 'asc' },
    take: 200,
  });
  const where = { branchId: { in: branches.map((b) => b.id) } };
  const [targets, leads, enrolled, payments] = await Promise.all([
    ctx.prisma.kpiTarget.findMany({ where: { ...where, month } }),
    ctx.prisma.lead.groupBy({
      by: ['branchId'],
      where: { ...where, mergedIntoId: null, createdAt: range },
      _count: true,
    }),
    ctx.prisma.enrollment.findMany({
      where: { startedAt: range, class: where, transferredFromId: null },
      select: { class: { select: { branchId: true } } },
    }),
    ctx.prisma.payment.groupBy({
      by: ['branchId', 'kind'],
      where: { ...where, receivedAt: range },
      _sum: { amount: true },
    }),
  ]);
  const money = (branchId: string, kind: 'PAYMENT' | 'REFUND') =>
    payments.find((p) => p.branchId === branchId && p.kind === kind)?._sum.amount ?? 0;
  return {
    items: branches.flatMap((b) => {
      const actuals = {
        NEW_LEADS: leads.find((l) => l.branchId === b.id)?._count ?? 0,
        ENROLLMENTS: enrolled.filter((e) => e.class.branchId === b.id).length,
        REVENUE: money(b.id, 'PAYMENT') - money(b.id, 'REFUND'),
      };
      return (['NEW_LEADS', 'ENROLLMENTS', 'REVENUE'] as const).map((metric) => ({
        branchId: b.id,
        branchName: b.name,
        metric,
        target: targets.find((t) => t.branchId === b.id && t.metric === metric)?.target ?? null,
        actual: actuals[metric],
      }));
    }),
  };
}

export async function setKpiTarget(
  ctx: IdentityContext,
  actor: Actor,
  input: KpiTargetInput,
  meta: RequestMeta,
) {
  const scope = requireScope(actor, 'finance:refund');
  if (scope !== 'all' && !scope.includes(input.branchId)) {
    throw new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
  }
  const { branchId, month, metric, target } = input;
  await ctx.prisma.$transaction(async (tx) => {
    const row = await tx.kpiTarget.upsert({
      where: { branchId_month_metric: { branchId, month, metric } },
      create: input,
      update: { target },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'reports.kpi_target_set',
      objectType: 'kpi_target',
      objectId: row.id,
      data: { target },
    });
  });
  return kpiReport(ctx, actor, month);
}
