import { type CertificateTemplate, certificateTemplateSchema } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';

const KEY = 'certificate';

/** Public: it is printed on every certificate. Empty fields fall back to the standard wording. */
export async function getCertificateTemplate(ctx: IdentityContext): Promise<CertificateTemplate> {
  const row = await ctx.prisma.siteSetting.findUnique({ where: { key: KEY } });
  return certificateTemplateSchema
    .catch(certificateTemplateSchema.parse({}))
    .parse(row?.data ?? {});
}

// shortcut: last save wins; add the version check of updateSite if two people edit this at once.
export async function updateCertificateTemplate(
  ctx: IdentityContext,
  actor: Actor,
  input: CertificateTemplate,
  meta: RequestMeta,
): Promise<CertificateTemplate> {
  requireScope(actor, 'curriculum:manage');
  await ctx.prisma.$transaction(async (tx) => {
    const data = { data: input, updatedBy: actor.userId };
    await tx.siteSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, version: 1, ...data },
      update: { version: { increment: 1 }, ...data },
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'certificate.template_updated',
      objectType: 'site_setting',
      objectId: KEY,
    });
  });
  return input;
}
