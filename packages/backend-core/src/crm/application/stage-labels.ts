import type { StageLabelInput } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

export async function listStageLabels(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'leads:read');
  return { items: await ctx.prisma.stageLabel.findMany() };
}

/** One wording for every branch, so only someone who assigns leads everywhere may change it. */
export async function saveStageLabel(
  ctx: IdentityContext,
  actor: Actor,
  { stage, label, hidden }: StageLabelInput,
  meta: RequestMeta,
) {
  if (requireScope(actor, 'leads:assign') !== 'all') {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Chỉ quản trị toàn hệ thống đổi tên bước');
  }
  await ctx.prisma.$transaction(async (tx) => {
    if (label || hidden) {
      await tx.stageLabel.upsert({
        where: { stage },
        create: { stage, label, hidden },
        update: { label, hidden },
      });
    } else {
      await tx.stageLabel.deleteMany({ where: { stage } });
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.stage_label_saved',
      objectType: 'stage_label',
      objectId: stage,
    });
  });
  return listStageLabels(ctx, actor);
}
