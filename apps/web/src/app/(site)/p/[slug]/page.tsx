import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageBody } from '../../../../components/page-body';
import { getPage } from '../../../../lib/public-api';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'PAGE') return {};
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? page.summary ?? undefined,
  };
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'PAGE') notFound();
  return (
    <article className="space-y-3">
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      <PageBody html={page.body} />
    </article>
  );
}
