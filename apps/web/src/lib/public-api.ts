import { headers } from 'next/headers';
import { cache } from 'react';
import {
  type SiteSettings,
  publicBranchesSchema,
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

export const getPage = (slug: string) =>
  read(`/pages/${encodeURIComponent(slug)}`, publicPageSchema);
export const listPages = (kind: 'POST' | 'COURSE', page = 1, pageSize = 12) =>
  read(`/pages?kind=${kind}&page=${page}&pageSize=${pageSize}`, publicPageListSchema);
export const getSchedule = (branchId?: string) =>
  read(`/schedule${branchId ? `?branchId=${branchId}` : ''}`, publicScheduleSchema);
export const getBranches = () => read('/branches', publicBranchesSchema);
export const getSitemap = () => read('/sitemap', publicSitemapSchema);

export const siteUrl = () => (process.env.APP_ORIGIN ?? 'http://localhost:3000').replace(/\/$/, '');
