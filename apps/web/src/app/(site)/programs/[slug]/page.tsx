import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BlockCard } from '../../../../components/block-card';
import { PageBody } from '../../../../components/page-body';
import { Breadcrumb, JsonLd, ShareLinks } from '../../../../components/seo';
import { getBlocks, getCourseFacts, getPage, siteUrl } from '../../../../lib/public-api';
import { pageMetadata } from '../../../../lib/seo';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') return {};
  return pageMetadata(page, `/programs/${page.slug}`);
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') notFound();
  const [facts, teachers, faq] = await Promise.all([
    getCourseFacts(page.slug),
    // The course page must still open when these cannot be read.
    getBlocks('TEACHER').catch(() => null),
    getBlocks('FAQ').catch(() => null),
  ]);
  const signUp = `/contact?program=${encodeURIComponent(page.title)}`;
  return (
    <article className="space-y-3">
      <Breadcrumb
        items={[
          { name: 'Trang chủ', path: '/' },
          { name: 'Khóa học', path: '/programs' },
          { name: page.title, path: `/programs/${page.slug}` },
        ]}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Course',
          name: page.title,
          headline: page.title,
          description: page.summary ?? undefined,
          url: `${siteUrl()}/programs/${page.slug}`,
        }}
      />
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      {page.course && (
        <p className="text-sm text-muted-foreground">
          {page.course.programName} · Cấp {page.course.level} · {page.course.ageMin}–
          {page.course.ageMax} tuổi
        </p>
      )}
      <PageBody html={page.body} />
      {facts && facts.plans.length > 0 && (
        <section aria-labelledby="fees">
          <h2 id="fees" className="text-xl font-semibold">
            Học phí
          </h2>
          {facts.plans.map((p) => (
            <p key={p.name}>
              {p.name}: {p.amount.toLocaleString('vi-VN')} đ{p.unit === 'SESSION' ? '/buổi' : ''}
            </p>
          ))}
        </section>
      )}
      {facts && facts.classes.length > 0 && (
        <section aria-labelledby="classes">
          <h2 id="classes" className="text-xl font-semibold">
            Lớp sắp khai giảng
          </h2>
          {facts.classes.map((c) => (
            <p key={`${c.className}-${c.startDate}`}>
              {c.startDate.split('-').reverse().join('/')} · {c.className} · {c.branchName}
            </p>
          ))}
        </section>
      )}
      {!!teachers?.items.length && (
        <section aria-labelledby="teachers">
          <h2 id="teachers" className="mb-3 text-xl font-semibold">
            Đội ngũ giáo viên
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {teachers.items.map((b) => (
              <BlockCard key={b.id} block={b} />
            ))}
          </div>
        </section>
      )}
      {!!faq?.items.length && (
        <section aria-labelledby="faq">
          <h2 id="faq" className="text-xl font-semibold">
            Câu hỏi thường gặp
          </h2>
          {faq.items.map((b) => (
            <details key={b.id} className="border-b border-border">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">{b.title}</summary>
              <p className="pb-3 text-sm whitespace-pre-line">{b.body}</p>
            </details>
          ))}
        </section>
      )}
      <ShareLinks url={`${siteUrl()}/programs/${page.slug}`} title={page.title} />
      <Link
        href={signUp}
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
      >
        Đăng ký học thử
      </Link>
    </article>
  );
}
