import { headers } from 'next/headers';
import { cache } from 'react';
import { getLocale } from './locale';
import {
  type BlockKind,
  publicTrialSlotsSchema,
  type SiteSettings,
  blockListSchema,
  certificateCheckSchema,
  certificateTemplateSchema,
  courseFactsSchema,
  publicBranchesSchema,
  publicCompetitionsSchema,
  publicPageListSchema,
  publicPageSchema,
  publicScheduleSchema,
  publicSitemapSchema,
  siteSettingsViewSchema,
} from '@futuretech/contracts';

/** Server-side reads of the public API. Pages are always fresh: an editor's change shows at once. */
const base = () => `${process.env.API_INTERNAL_URL ?? 'http://localhost:3001'}/api/v1/public`;

interface Schema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

async function read<T>(path: string, schema: Schema<T>): Promise<T | null> {
  // Without the visitor's address every page view would count against one shared limit.
  const forwarded = (await headers()).get('x-forwarded-for');
  const response = await fetch(`${base()}${path}`, {
    cache: 'no-store',
    headers: { accept: 'application/json', ...(forwarded ? { 'x-forwarded-for': forwarded } : {}) },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Public API ${response.status}`);
  const parsed = schema.safeParse(await response.json());
  if (!parsed.success) throw new Error('Public API returned unexpected data');
  return parsed.data;
}

const FALLBACK_SITE: SiteSettings = {
  brandName: 'FutureTech',
  social: {},
  menu: [],
  tracking: {},
};

/** The site must still open when the settings cannot be read. */
export const getSite = cache(async () => {
  try {
    return (await read('/site', siteSettingsViewSchema))?.settings ?? FALLBACK_SITE;
  } catch {
    return FALLBACK_SITE;
  }
});

export const getPage = async (slug: string) =>
  read(`/pages/${encodeURIComponent(slug)}?lang=${await getLocale()}`, publicPageSchema);
export const listPages = async (
  kind: 'POST' | 'COURSE',
  page = 1,
  pageSize = 12,
  filter: { category?: string; tag?: string } = {},
) => {
  const query = new URLSearchParams({ kind, page: String(page), pageSize: String(pageSize) });
  query.set('lang', await getLocale());
  if (filter.category) query.set('category', filter.category);
  if (filter.tag) query.set('tag', filter.tag);
  return read(`/pages?${query}`, publicPageListSchema);
};
export const getSchedule = (branchId?: string) =>
  read(`/schedule${branchId ? `?branchId=${branchId}` : ''}`, publicScheduleSchema);
export const getBranches = () => read('/branches', publicBranchesSchema);
export const getTrialSlots = () => read('/trial-slots', publicTrialSlotsSchema);
export const getCompetitions = () => read('/competitions', publicCompetitionsSchema);
export const getSitemap = () => read('/sitemap', publicSitemapSchema);

export const siteUrl = () => (process.env.APP_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');

/**
 * A block written for `/en...` is the English one. A kind with no English block yet shows the
 * Vietnamese ones rather than nothing.
 */
export async function getBlocks(kind: BlockKind) {
  const all = await read(`/blocks?kind=${kind}`, blockListSchema);
  if (!all) return all;
  const english = (path: string | null) => !!path && /^\/en(\/|$)/.test(path);
  const own = all.items
    .filter((b) => english(b.path))
    .map((b) => ({ ...b, path: b.path!.slice(3) || null }));
  const rest = all.items.filter((b) => !english(b.path));
  return { items: (await getLocale()) === 'en' && own.length > 0 ? own : rest };
}
export const checkCertificate = (code: string) =>
  read(`/certificates/${encodeURIComponent(code)}`, certificateCheckSchema);
export const getCertificateTemplate = () =>
  read('/certificate-template', certificateTemplateSchema);
export const getCourseFacts = (slug: string) =>
  read(`/courses/${encodeURIComponent(slug)}/facts`, courseFactsSchema);
