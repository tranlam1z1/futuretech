import type { MetadataRoute } from 'next';
import { getSitemap, siteUrl } from '../lib/public-api';

export const dynamic = 'force-dynamic';

const PATH = { PAGE: '/p/', POST: '/blog/', COURSE: '/programs/' } as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const fixed = [
    '',
    '/programs',
    '/schedule',
    '/about',
    '/blog',
    '/contact',
    '/c/gallery',
    '/c/student-work',
    '/c/events',
    '/competitions',
  ].map((path) => ({
    url: `${base}${path}`,
  }));
  const pages = (await getSitemap().catch(() => null))?.items ?? [];
  return [
    ...fixed,
    ...pages.map((p) => ({
      url: `${base}${p.slug === 'home' && p.kind === 'PAGE' ? '' : `${PATH[p.kind]}${p.slug}`}`,
      lastModified: p.publishedAt,
    })),
  ];
}
