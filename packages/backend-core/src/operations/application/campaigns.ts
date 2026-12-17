import type { CampaignInput } from '@futuretech/contracts';
import { branchScope } from '../../identity/domain/access.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { asDate, conflict, isoDay, notFound } from './common.js';

export async function listCampaigns(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'campaigns:manage');
  const rows = await ctx.prisma.campaign.findMany({ orderBy: { startDate: 'desc' }, take: 200 });
  const revenue = await revenueByCampaign(
    ctx,
    actor,
    rows.map((r) => r.code),
  );
  const leads = await ctx.prisma.lead.groupBy({
    by: ['utmCampaign', 'stage'],
    where: { utmCampaign: { in: rows.map((r) => r.code) }, mergedIntoId: null },
    _count: true,
  });
  return {
    items: rows.map((r) => {
      const own = leads.filter((l) => l.utmCampaign === r.code);
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        channel: r.channel,
        cost: r.cost,
        startDate: isoDay(r.startDate),
        endDate: isoDay(r.endDate),
        version: r.version,
        leads: own.reduce((sum, l) => sum + l._count, 0),
        enrolled: own.filter((l) => l.stage === 'ENROLLED').reduce((sum, l) => sum + l._count, 0),
        revenue: revenue ? (revenue.get(r.code) ?? 0) : null,
      };
    }),
  };
}

/**
 * Money received, less refunds, from pupils whose lead carried the campaign code. Money is only
 * shown to a reader with organisation-wide finance rights; otherwise `null`.
 */
async function revenueByCampaign(ctx: IdentityContext, actor: Actor, codes: string[]) {
  if (branchScope(actor.grants, 'finance:read') !== 'all') return null;
  const leads = await ctx.prisma.lead.findMany({
    where: { utmCampaign: { in: codes }, mergedIntoId: null, studentId: { not: null } },
    select: { utmCampaign: true, studentId: true },
  });
  const campaignOf = new Map(leads.map((l) => [l.studentId!, l.utmCampaign!]));
  const payments = await ctx.prisma.payment.findMany({
    where: { receivable: { contract: { studentId: { in: [...campaignOf.keys()] } } } },
    select: {
      amount: true,
      kind: true,
      receivable: { select: { contract: { select: { studentId: true } } } },
    },
  });
  const totals = new Map<string, number>();
  for (const p of payments) {
    const code = campaignOf.get(p.receivable.contract.studentId)!;
    totals.set(code, (totals.get(code) ?? 0) + (p.kind === 'PAYMENT' ? p.amount : -p.amount));
  }
  return totals;
}

export async function saveCampaign(
  ctx: IdentityContext,
  actor: Actor,
  input: CampaignInput,
  meta: RequestMeta,
  id?: string,
) {
  requireScope(actor, 'campaigns:manage');
  const data = { ...input, startDate: asDate(input.startDate), endDate: asDate(input.endDate) };
  await ctx.prisma.$transaction(async (tx) => {
    const taken = await tx.campaign.findUnique({ where: { code: input.code } });
    if (taken && taken.id !== id) throw conflict('CODE_TAKEN', 'Mã chiến dịch đã được dùng');
    if (id && !(await tx.campaign.findUnique({ where: { id } }))) throw notFound();
    const row = id
      ? await tx.campaign.update({ where: { id }, data: { ...data, version: { increment: 1 } } })
      : await tx.campaign.create({ data });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: id ? 'marketing.campaign_updated' : 'marketing.campaign_created',
      objectType: 'campaign',
      objectId: row.id,
      data: { cost: input.cost },
    });
  });
  return listCampaigns(ctx, actor);
}
