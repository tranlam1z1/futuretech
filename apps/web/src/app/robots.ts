import type { MetadataRoute } from 'next';
import { siteUrl } from '../lib/public-api';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/staff', '/teacher', '/parent', '/student', '/login', '/api'],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
