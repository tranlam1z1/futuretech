import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageBody } from '../../../../components/page-body';
import { dayKey } from '../../../../lib/time';
import { getPage } from '../../../../lib/public-api';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'POST') return {};
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? page.summary ?? undefined,
  };
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'POST') notFound();
  return (
    <article className="space-y-3">
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      <p className="text-sm text-muted-foreground">
        {dayKey(page.publishedAt).split('-').reverse().join('/')}
      </p>
      <PageBody html={page.body} />
    </article>
  );
}
