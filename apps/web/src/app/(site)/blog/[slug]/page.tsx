import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageBody } from '../../../../components/page-body';
import { Breadcrumb, JsonLd, ShareLinks } from '../../../../components/seo';
import { dayKey } from '../../../../lib/time';
import { getPage, siteUrl } from '../../../../lib/public-api';
import { pageMetadata } from '../../../../lib/seo';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'POST') return {};
  return pageMetadata(page, `/blog/${page.slug}`);
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'POST') notFound();
  return (
    <article className="space-y-3">
      <Breadcrumb
        items={[
          { name: 'Trang chủ', path: '/' },
          { name: 'Tin tức', path: '/blog' },
          { name: page.title, path: `/blog/${page.slug}` },
        ]}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          name: page.title,
          headline: page.title,
          description: page.summary ?? undefined,
          url: `${siteUrl()}/blog/${page.slug}`,
        }}
      />
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      <p className="text-sm text-muted-foreground">
        {dayKey(page.publishedAt).split('-').reverse().join('/')}
      </p>
      <PageBody html={page.body} />
      <ShareLinks url={`${siteUrl()}/blog/${page.slug}`} title={page.title} />
    </article>
  );
}
