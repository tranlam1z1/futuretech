import { type SiteSettings, siteSettingsSchema } from '@futuretech/contracts';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

const KEY = 'site';
export const DEFAULT_SITE: SiteSettings = {
  brandName: 'FutureTech',
  social: {},
  menu: [],
  tracking: {},
};

/** Public: brand, contact, menu, footer and tracking ids. Nothing private lives here. */
export async function getSite(ctx: IdentityContext) {
  const row = await ctx.prisma.siteSetting.findUnique({ where: { key: KEY } });
  const parsed = row ? siteSettingsSchema.safeParse(row.data) : null;
  return { settings: parsed?.success ? parsed.data : DEFAULT_SITE, version: row?.version ?? 0 };
}

export async function updateSite(
  ctx: IdentityContext,
  actor: Actor,
  input: { settings: SiteSettings; version: number },
  meta: RequestMeta,
) {
  requireScope(actor, 'cms:publish');
  return ctx.prisma.$transaction(async (tx) => {
    const current = await tx.siteSetting.findUnique({ where: { key: KEY } });
    if ((current?.version ?? 0) !== input.version) {
      throw new DomainError(
        'conflict',
        'STALE_VERSION',
        'Cấu hình đã được người khác sửa. Vui lòng tải lại.',
      );
    }
    const version = input.version + 1;
    const data = { data: input.settings, version, updatedBy: actor.userId };
    const lost = () =>
      new DomainError(
        'conflict',
        'STALE_VERSION',
        'Cấu hình đã được người khác sửa. Vui lòng tải lại.',
      );
    if (current) {
      const { count } = await tx.siteSetting.updateMany({
        where: { key: KEY, version: input.version },
        data,
      });
      if (count === 0) throw lost();
    } else {
      // Two first saves at once: the primary key lets only one through.
      await tx.siteSetting
        .create({ data: { key: KEY, ...data } })
        .catch((error: { code?: string }) => {
          throw error.code === 'P2002' ? lost() : error;
        });
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'cms.site_updated',
      objectType: 'site_setting',
      objectId: KEY,
    });
    return { settings: input.settings, version };
  });
}
