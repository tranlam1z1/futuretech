import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageBody } from '../../../../components/page-body';
import { getPage } from '../../../../lib/public-api';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') return {};
  return {
    title: page.seoTitle ?? page.title,
    description: page.seoDescription ?? page.summary ?? undefined,
  };
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') notFound();
  return (
    <article className="space-y-3">
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      {page.course && (
        <p className="text-sm text-muted-foreground">
          {page.course.programName} · Cấp {page.course.level} · {page.course.ageMin}–
          {page.course.ageMax} tuổi
        </p>
      )}
      <PageBody html={page.body} />
      <Link
        href="/contact"
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        Đăng ký học thử
      </Link>
    </article>
  );
}
