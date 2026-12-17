import { Prisma } from '@futuretech/database';
import { branchScope } from '../../identity/domain/access.js';
import type { Db, IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { periodOf, type ReportFilter } from '../../reporting/application/business-reports.js';
import { vnToday } from '../domain/money.js';
import { balances, inBranches, inScope, notFound, owedColumns, reaches } from './access.js';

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
  /** Debt as of today, whatever the period. */
  outstanding: number;
  overdue: number;
}

export async function financeReport(ctx: IdentityContext, actor: Actor, filter: ReportFilter) {
  const scope = requireScope(actor, 'finance:read');
  if (filter.branchId && !reaches(scope, filter.branchId)) throw notFound();
  const branches = filter.branchId ? { in: [filter.branchId] } : inScope(scope);
  const period = periodOf(filter);
  const today = vnToday();
  const from = period.start.toISOString();
  const to = period.end.toISOString();
  // Added up in the database, never capped (a cap would understate money).
  const [sums, debts, branchRows, courseRows] = await Promise.all([
    ctx.prisma.$queryRaw<
      {
        branchId: string;
        courseId: string;
        contracted: number;
        collected: number;
        refunded: number;
      }[]
    >`
      SELECT m.branch_id AS "branchId", f.course_id AS "courseId",
        SUM(m.contracted)::float8 AS contracted, SUM(m.collected)::float8 AS collected,
        SUM(m.refunded)::float8 AS refunded
      FROM (
        SELECT branch_id, fee_plan_id, total AS contracted, 0 AS collected, 0 AS refunded
        FROM contracts
        WHERE status = 'CONFIRMED'
          AND confirmed_at >= ${from}::timestamptz AND confirmed_at < ${to}::timestamptz
        UNION ALL
        SELECT p.branch_id, c.fee_plan_id, 0,
          CASE WHEN p.kind = 'PAYMENT' THEN p.amount ELSE 0 END,
          CASE WHEN p.kind = 'REFUND' THEN p.amount ELSE 0 END
        FROM payments p
        JOIN receivables r ON r.id = p.receivable_id
        JOIN contracts c ON c.id = r.contract_id
        WHERE p.received_at >= ${from}::timestamptz AND p.received_at < ${to}::timestamptz
      ) m
      JOIN fee_plans f ON f.id = m.fee_plan_id
      WHERE ${inBranches(Prisma.sql`m.branch_id`, branches)}
      GROUP BY m.branch_id, f.course_id`,
    ctx.prisma.$queryRaw<
      { branchId: string; courseId: string; outstanding: number; overdue: number }[]
    >`
      SELECT "branchId", "courseId", ${owedColumns(today)}
      FROM (
        SELECT b.*, c.branch_id AS "branchId", f.course_id AS "courseId"
        FROM (${balances(branches)}) b
        JOIN contracts c ON c.number = b.contract_number
        JOIN fee_plans f ON f.id = c.fee_plan_id
      ) d
      GROUP BY "branchId", "courseId"`,
    ctx.prisma.branch.findMany({ select: { id: true, name: true } }),
    ctx.prisma.course.findMany({ select: { id: true, name: true } }),
  ]);

  const group = (names: Map<string, string>) =>
    new Map<string, MoneyRow>(
      [...names].map(([id, name]) => [
        id,
        { id, name, contracted: 0, collected: 0, refunded: 0, outstanding: 0, overdue: 0 },
      ]),
    );
  const byBranch = group(new Map(branchRows.map((b) => [b.id, b.name])));
  const byCourse = group(new Map(courseRows.map((c) => [c.id, c.name])));
  for (const s of sums) {
    for (const row of [byBranch.get(s.branchId)!, byCourse.get(s.courseId)!]) {
      row.contracted += s.contracted;
      row.collected += s.collected;
      row.refunded += s.refunded;
    }
  }
  for (const d of debts) {
    for (const row of [byBranch.get(d.branchId)!, byCourse.get(d.courseId)!]) {
      row.outstanding += d.outstanding;
      row.overdue += d.overdue;
    }
  }
  const used = (rows: Map<string, MoneyRow>) =>
    [...rows.values()]
      .filter((r) => r.contracted || r.collected || r.refunded || r.outstanding)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const total = (pick: (r: MoneyRow) => number) => used(byBranch).reduce((s, r) => s + pick(r), 0);
  return {
    period: { from: period.from, to: period.to },
    totals: {
      contracted: total((r) => r.contracted),
      collected: total((r) => r.collected),
      refunded: total((r) => r.refunded),
      outstanding: total((r) => r.outstanding),
      overdue: total((r) => r.overdue),
    },
    byBranch: used(byBranch),
    byCourse: used(byCourse),
  };
}
