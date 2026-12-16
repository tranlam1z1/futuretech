import { branchScope } from '../../identity/domain/access.js';
import type { Db, IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { periodOf, type ReportFilter } from '../../reporting/application/business-reports.js';
import { receivableStatus, vnToday } from '../domain/money.js';
import { day, inScope, netPaid, notFound, reaches } from './access.js';

interface Window {
  start: Date;
  end: Date;
}

/** Signed (contracted) is kept apart from collected (money actually received, net of refunds). */
export async function revenueOf(
  db: Db,
  actor: Actor,
  window: Window,
  branches?: { in: string[] },
): Promise<{ contracted: number; collected: number } | null> {
  const scope = branchScope(actor.grants, 'finance:read');
  if (scope === null) return null;
  const allowed =
    scope === 'all'
      ? branches
      : { in: branches ? branches.in.filter((b) => scope.includes(b)) : scope };
  const [contracts, payments] = await Promise.all([
    db.contract.aggregate({
      where: {
        status: 'CONFIRMED',
        confirmedAt: { gte: window.start, lt: window.end },
        branchId: allowed,
      },
      _sum: { total: true },
    }),
    db.payment.groupBy({
      by: ['kind'],
      where: { receivedAt: { gte: window.start, lt: window.end }, branchId: allowed },
      _sum: { amount: true },
    }),
  ]);
  const sum = (kind: string) => payments.find((p) => p.kind === kind)?._sum.amount ?? 0;
  return { contracted: contracts._sum.total ?? 0, collected: sum('PAYMENT') - sum('REFUND') };
}

export interface MoneyRow {
  id: string;
  name: string;
  contracted: number;
  collected: number;
  refunded: number;
}

export async function financeReport(ctx: IdentityContext, actor: Actor, filter: ReportFilter) {
  const scope = requireScope(actor, 'finance:read');
  if (filter.branchId && !reaches(scope, filter.branchId)) throw notFound();
  const branches = filter.branchId ? { in: [filter.branchId] } : inScope(scope);
  const period = periodOf(filter);
  // shortcut: rows are summed here, never capped (a cap would understate money). Aggregate in SQL
  // when this gets slow.
  const [contracts, payments, receivables, branchRows, courseRows] = await Promise.all([
    ctx.prisma.contract.findMany({
      where: {
        status: 'CONFIRMED',
        confirmedAt: { gte: period.start, lt: period.end },
        branchId: branches,
      },
      select: { branchId: true, total: true, feePlan: { select: { courseId: true } } },
    }),
    ctx.prisma.payment.findMany({
      where: { receivedAt: { gte: period.start, lt: period.end }, branchId: branches },
      select: {
        branchId: true,
        kind: true,
        amount: true,
        receivable: {
          select: { contract: { select: { feePlan: { select: { courseId: true } } } } },
        },
      },
    }),
    ctx.prisma.receivable.findMany({
      where: { contract: { status: 'CONFIRMED' }, branchId: branches },
      select: { id: true, amount: true, dueDate: true },
    }),
    ctx.prisma.branch.findMany({ select: { id: true, name: true } }),
    ctx.prisma.course.findMany({ select: { id: true, name: true } }),
  ]);

  const group = (names: Map<string, string>) =>
    new Map<string, MoneyRow>(
      [...names].map(([id, name]) => [id, { id, name, contracted: 0, collected: 0, refunded: 0 }]),
    );
  const byBranch = group(new Map(branchRows.map((b) => [b.id, b.name])));
  const byCourse = group(new Map(courseRows.map((c) => [c.id, c.name])));
  for (const c of contracts) {
    byBranch.get(c.branchId)!.contracted += c.total;
    byCourse.get(c.feePlan.courseId)!.contracted += c.total;
  }
  for (const p of payments) {
    const field = p.kind === 'PAYMENT' ? 'collected' : 'refunded';
    byBranch.get(p.branchId)![field] += p.amount;
    byCourse.get(p.receivable.contract.feePlan.courseId)![field] += p.amount;
  }
  const net = await netPaid(
    ctx.prisma,
    receivables.map((r) => r.id),
  );
  const today = vnToday();
  let outstanding = 0;
  let overdue = 0;
  for (const r of receivables) {
    const paid = net.get(r.id) ?? 0;
    const owed = Math.max(r.amount - paid, 0);
    outstanding += owed;
    if (receivableStatus(r.amount, paid, day(r.dueDate), today) === 'OVERDUE') overdue += owed;
  }
  const used = (rows: Map<string, MoneyRow>) =>
    [...rows.values()]
      .filter((r) => r.contracted || r.collected || r.refunded)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const total = (pick: (r: MoneyRow) => number) => used(byBranch).reduce((s, r) => s + pick(r), 0);
  return {
    period: { from: period.from, to: period.to },
    totals: {
      contracted: total((r) => r.contracted),
      collected: total((r) => r.collected),
      refunded: total((r) => r.refunded),
      outstanding,
      overdue,
    },
    byBranch: used(byBranch),
    byCourse: used(byCourse),
  };
}
