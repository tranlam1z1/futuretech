import type { PublicPage } from '@futuretech/contracts';
import type { Metadata } from 'next';
import { siteUrl } from './public-api';

export function pageMetadata(page: PublicPage, path: string): Metadata {
  const title = page.seoTitle ?? page.title;
  const description = page.seoDescription ?? page.summary ?? undefined;
  const url = `${siteUrl()}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: page.kind === 'POST' ? 'article' : 'website' },
  };
}
