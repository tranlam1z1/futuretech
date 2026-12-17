import type { Prisma } from '@futuretech/database';
import { notFound } from '../../academic/application/access.js';
import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { branchScope } from '../../identity/domain/access.js';
import { revenueOf } from '../../billing/application/finance-report.js';
import { ownerAt } from '../domain/attribution.js';

const DAY = 24 * 60 * 60_000;
const VN_OFFSET = '+07:00';
const MAX_LEADS = 20_000;

export interface ReportFilter {
  from?: string;
  to?: string;
  branchId?: string;
}

/** `null` is "not applicable": a zero denominator is never shown as 0%. */
const ratio = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

const vnDay = (iso: string) => new Date(`${iso}T00:00:00${VN_OFFSET}`);
const isoDay = (date: Date) => new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

/** Days are Vietnamese calendar days, `to` included. Default: the last 30 days. */
export function periodOf(filter: ReportFilter, now = new Date()) {
  const to = filter.to ?? isoDay(now);
  const from = filter.from ?? isoDay(new Date(vnDay(to).getTime() - 29 * DAY));
  return { from, to, start: vnDay(from), end: new Date(vnDay(to).getTime() + DAY) };
}

/** Branches the report covers; one outside the actor's reach is "not found". */
function branchesOf(actor: Actor, filter: ReportFilter): { in: string[] } | undefined {
  const scope = requireScope(actor, 'reports:read');
  if (filter.branchId) {
    if (scope !== 'all' && !scope.includes(filter.branchId)) throw notFound();
    return { in: [filter.branchId] };
  }
  return scope === 'all' ? undefined : { in: scope };
}

const leadsWhere = (
  actor: Actor,
  filter: ReportFilter,
  period: ReturnType<typeof periodOf>,
): Prisma.LeadWhereInput => ({
  branchId: branchesOf(actor, filter),
  mergedIntoId: null,
  createdAt: { gte: period.start, lt: period.end },
});

const periodView = (p: ReturnType<typeof periodOf>) => ({ from: p.from, to: p.to });

export async function dashboard(ctx: IdentityContext, actor: Actor, filter: ReportFilter) {
  const period = periodOf(filter);
  const branch = branchesOf(actor, filter);
  const where = leadsWhere(actor, filter, period);
  const classWhere: Prisma.SchoolClassWhereInput = { active: true, branchId: branch };

  const [grouped, seats, enrolled, finished, branches] = await Promise.all([
    ctx.prisma.lead.groupBy({ by: ['branchId', 'stage'], where, _count: { _all: true } }),
    ctx.prisma.schoolClass.aggregate({ where: classWhere, _sum: { capacity: true }, _count: true }),
    ctx.prisma.enrollment.count({ where: { status: 'ACTIVE', class: classWhere } }),
    ctx.prisma.enrollment.findMany({
      where: {
        status: 'COMPLETED',
        endedAt: { gte: period.start, lt: period.end },
        class: { branchId: branch },
      },
      select: { studentId: true, classId: true, endedAt: true },
    }),
    ctx.prisma.branch.findMany({ select: { id: true, name: true } }),
  ]);

  const stageCounts = new Map<string, number>();
  const byBranch = new Map<string, { leads: number; enrolled: number }>();
  for (const g of grouped) {
    const n = g._count._all;
    stageCounts.set(g.stage, (stageCounts.get(g.stage) ?? 0) + n);
    const row = byBranch.get(g.branchId) ?? { leads: 0, enrolled: 0 };
    row.leads += n;
    if (g.stage === 'ENROLLED') row.enrolled += n;
    byBranch.set(g.branchId, row);
  }
  const total = [...stageCounts.values()].reduce((a, b) => a + b, 0);
  const won = stageCounts.get('ENROLLED') ?? 0;
  const names = new Map(branches.map((b) => [b.id, b.name]));

  // A student renews when a new enrolment in another class starts after the old one ended.
  const students = [...new Set(finished.map((f) => f.studentId))];
  const later = await ctx.prisma.enrollment.findMany({
    where: { studentId: { in: students }, status: { in: ['PENDING', 'ACTIVE', 'COMPLETED'] } },
    select: { studentId: true, classId: true, startedAt: true },
  });
  const renewed = new Set(
    finished
      .filter((f) =>
        later.some(
          (l) =>
            l.studentId === f.studentId && l.classId !== f.classId && l.startedAt >= f.endedAt!,
        ),
      )
      .map((f) => f.studentId),
  );

  const seatCount = seats._sum.capacity ?? 0;
  return {
    period: periodView(period),
    leads: {
      total,
      enrolled: won,
      lost: stageCounts.get('LOST') ?? 0,
      conversionRate: ratio(won, total),
    },
    funnel: ['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIALED', 'REGISTERED', 'ENROLLED', 'LOST'].map(
      (stage) => ({ stage, count: stageCounts.get(stage) ?? 0 }),
    ),
    byBranch: [...byBranch.entries()]
      .map(([id, v]) => ({
        branchId: id,
        name: names.get(id) ?? '',
        leads: v.leads,
        enrolled: v.enrolled,
        conversionRate: ratio(v.enrolled, v.leads),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    capacity: {
      classes: seats._count,
      seats: seatCount,
      enrolled,
      fillRate: ratio(enrolled, seatCount),
    },
    renewal: {
      base: students.length,
      renewed: renewed.size,
      rate: ratio(renewed.size, students.length),
    },
    revenue: await revenueOf(ctx.prisma, actor, period, branch),
  };
}

/**
 * Net money received in the period from pupils who came in through a lead, to that lead's owner.
 * `null` without the right to see money; only branches the reader's finance scope reaches.
 */
async function revenueByConsultant(
  ctx: IdentityContext,
  actor: Actor,
  filter: ReportFilter,
  period: { start: Date; end: Date },
) {
  const finance = branchScope(actor.grants, 'finance:read');
  if (!finance) return null;
  const branches = [branchesOf(actor, filter), finance === 'all' ? undefined : { in: finance }].map(
    (branchId) => ({ branchId }),
  );
  const payments = await ctx.prisma.payment.findMany({
    where: { AND: branches, receivedAt: { gte: period.start, lt: period.end } },
    select: {
      kind: true,
      amount: true,
      receivable: { select: { contract: { select: { studentId: true, createdAt: true } } } },
    },
  });
  const leads = await ctx.prisma.lead.findMany({
    where: {
      studentId: { in: [...new Set(payments.map((p) => p.receivable.contract.studentId))] },
    },
    select: {
      studentId: true,
      assigneeId: true,
      createdAt: true,
      events: {
        where: { kind: 'ENROLLED' },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { createdAt: true },
      },
    },
  });
  const byStudent = new Map<string, { assigneeId: string | null; at: number }[]>();
  for (const l of leads) {
    const list = byStudent.get(l.studentId!) ?? [];
    list.push({ assigneeId: l.assigneeId, at: (l.events[0]?.createdAt ?? l.createdAt).getTime() });
    byStudent.set(l.studentId!, list);
  }
  const totals = new Map<string | null, number>();
  for (const p of payments) {
    const { studentId, createdAt } = p.receivable.contract;
    const owner = ownerAt(byStudent.get(studentId) ?? [], createdAt.getTime());
    if (owner === undefined) continue;
    totals.set(owner, (totals.get(owner) ?? 0) + (p.kind === 'PAYMENT' ? p.amount : -p.amount));
  }
  return totals;
}

export async function consultantReport(ctx: IdentityContext, actor: Actor, filter: ReportFilter) {
  const period = periodOf(filter);
  const where = leadsWhere(actor, filter, period);
  const [leads, calls] = await Promise.all([
    ctx.prisma.lead.findMany({
      where,
      select: { assigneeId: true, stage: true },
      take: MAX_LEADS,
    }),
    ctx.prisma.leadEvent.groupBy({
      by: ['actorId'],
      where: {
        kind: 'CALL',
        createdAt: { gte: period.start, lt: period.end },
        lead: { branchId: branchesOf(actor, filter), mergedIntoId: null },
      },
      _count: { _all: true },
    }),
  ]);
  const rows = new Map<string | null, { leads: number; enrolled: number; calls: number }>();
  const row = (id: string | null) => {
    const found = rows.get(id) ?? { leads: 0, enrolled: 0, calls: 0 };
    rows.set(id, found);
    return found;
  };
  for (const l of leads) {
    const r = row(l.assigneeId);
    r.leads += 1;
    if (l.stage === 'ENROLLED') r.enrolled += 1;
  }
  for (const c of calls) if (c.actorId) row(c.actorId).calls += c._count._all;
  const money = await revenueByConsultant(ctx, actor, filter, period);
  for (const id of money?.keys() ?? []) row(id);
  const ids = [...rows.keys()].filter((id): id is string => id !== null);
  const users = await ctx.prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return {
    period: periodView(period),
    items: [...rows.entries()]
      .map(([id, v]) => ({
        userId: id,
        name: id ? (names.get(id) ?? '') : 'Chưa phân công',
        leads: v.leads,
        calls: v.calls,
        enrolled: v.enrolled,
        conversionRate: ratio(v.enrolled, v.leads),
        revenue: money ? (money.get(id) ?? 0) : null,
      }))
      .sort((a, b) => b.leads - a.leads || a.name.localeCompare(b.name, 'vi')),
  };
}

export async function channelReport(ctx: IdentityContext, actor: Actor, filter: ReportFilter) {
  const period = periodOf(filter);
  const leads = await ctx.prisma.lead.findMany({
    where: leadsWhere(actor, filter, period),
    select: { source: true, utmCampaign: true, stage: true },
    take: MAX_LEADS,
  });
  // Cost is recorded for the whole organisation, so a branch view cannot be charged with it.
  const wholeOrganisation = !filter.branchId && branchScope(actor.grants, 'reports:read') === 'all';
  const campaigns = wholeOrganisation
    ? await ctx.prisma.campaign.findMany({
        // Campaign dates are calendar days (`@db.Date`): compare days, not Vietnamese instants,
        // which Prisma would cut to the UTC day and so lose a campaign starting on `to`.
        where: {
          startDate: { lte: new Date(`${period.to}T00:00:00Z`) },
          endDate: { gte: new Date(`${period.from}T00:00:00Z`) },
        },
      })
    : [];
  const tally = (key: (l: (typeof leads)[number]) => string | null) => {
    const map = new Map<string, { leads: number; enrolled: number }>();
    for (const l of leads) {
      const k = key(l);
      if (!k) continue;
      const r = map.get(k) ?? { leads: 0, enrolled: 0 };
      r.leads += 1;
      if (l.stage === 'ENROLLED') r.enrolled += 1;
      map.set(k, r);
    }
    return [...map.entries()]
      .map(([name, v]) => ({
        name,
        leads: v.leads,
        enrolled: v.enrolled,
        conversionRate: ratio(v.enrolled, v.leads),
        // No campaign cost is recorded yet, so cost per lead and CAC cannot be computed.
        costPerLead: null,
        cac: null,
      }))
      .sort((a, b) => b.leads - a.leads || a.name.localeCompare(b.name));
  };
  return {
    period: periodView(period),
    bySource: tally((l) => l.source),
    byCampaign: tally((l) => l.utmCampaign?.trim() || null).map((row) => {
      const cost = campaigns.find((c) => c.code === row.name)?.cost;
      if (cost === undefined) return row;
      return {
        ...row,
        costPerLead: row.leads > 0 ? Math.round(cost / row.leads) : null,
        cac: row.enrolled > 0 ? Math.round(cost / row.enrolled) : null,
      };
    }),
  };
}
