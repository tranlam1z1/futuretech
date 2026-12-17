import type { RoutingRuleInput } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { assignableIds, invalid, namesOf, notFound, requireBranch } from './shared.js';

export async function listRoutingRules(ctx: IdentityContext, actor: Actor) {
  const scope = requireScope(actor, 'leads:assign');
  const rows = await ctx.prisma.leadRoutingRule.findMany({
    where: scope === 'all' ? {} : { branchId: { in: scope } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  const [names, branches] = await Promise.all([
    namesOf(
      ctx.prisma,
      rows.map((r) => r.assigneeId),
    ),
    ctx.prisma.branch.findMany({ where: { id: { in: rows.map((r) => r.branchId) } } }),
  ]);
  return {
    items: rows.map((r) => ({
      id: r.id,
      branchName: branches.find((b) => b.id === r.branchId)?.name ?? '',
      source: r.source,
      program: r.program,
      assigneeName: names.get(r.assigneeId) ?? '',
    })),
  };
}

export async function createRoutingRule(
  ctx: IdentityContext,
  actor: Actor,
  input: RoutingRuleInput,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    await requireBranch(tx, actor, 'leads:assign', input.branchId);
    if (!(await assignableIds(tx, input.branchId)).includes(input.assigneeId)) {
      throw invalid('INVALID_ASSIGNEE', 'Người nhận phải là nhân viên tuyển sinh của cơ sở này');
    }
    const row = await tx.leadRoutingRule.create({ data: input });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.routing_rule_created',
      objectType: 'lead_routing_rule',
      objectId: row.id,
      branchId: input.branchId,
    });
  });
  return listRoutingRules(ctx, actor);
}

export async function removeRoutingRule(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  await ctx.prisma.$transaction(async (tx) => {
    const rule = await tx.leadRoutingRule.findUnique({ where: { id } });
    if (!rule) throw notFound();
    await requireBranch(tx, actor, 'leads:assign', rule.branchId);
    await tx.leadRoutingRule.delete({ where: { id } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.routing_rule_removed',
      objectType: 'lead_routing_rule',
      objectId: id,
      branchId: rule.branchId,
    });
  });
  return listRoutingRules(ctx, actor);
}
