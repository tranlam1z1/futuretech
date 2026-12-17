import type { JobApplicationInput } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { notFound } from './common.js';

export async function applyForJob(ctx: IdentityContext, input: JobApplicationInput) {
  // A bot that filled the trap gets the same answer and nothing is stored.
  if (input.website) return;
  await ctx.prisma.jobApplication.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      position: input.position,
      message: input.message,
      cvUrl: input.cvUrl ?? null,
    },
  });
}

export async function listJobApplications(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'hr:manage');
  const rows = await ctx.prisma.jobApplication.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      position: r.position,
      message: r.message,
      cvUrl: r.cvUrl,
      handled: r.handledAt !== null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function handleJobApplication(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  requireScope(actor, 'hr:manage');
  await ctx.prisma.$transaction(async (tx) => {
    const { count } = await tx.jobApplication.updateMany({
      where: { id },
      data: { handledAt: new Date() },
    });
    if (count === 0) throw notFound();
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'hr.application_handled',
      objectType: 'job_application',
      objectId: id,
    });
  });
  return listJobApplications(ctx, actor);
}
