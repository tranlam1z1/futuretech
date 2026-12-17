import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BlockCard } from '../../../../components/block-card';
import { PageBody } from '../../../../components/page-body';
import { Breadcrumb, JsonLd, ShareLinks } from '../../../../components/seo';
import { getBlocks, getCourseFacts, getPage, siteUrl } from '../../../../lib/public-api';
import { pageMetadata } from '../../../../lib/seo';
import { getT } from '../../../../lib/locale';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') return {};
  return pageMetadata(page, `/programs/${page.slug}`);
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'COURSE') notFound();
  const t = await getT();
  const [facts, teachers, faq] = await Promise.all([
    getCourseFacts(page.slug),
    // The course page must still open when these cannot be read.
    getBlocks('TEACHER').catch(() => null),
    getBlocks('FAQ').catch(() => null),
  ]);
  // Blocks written for this course replace the general ones.
  const here = <T extends { path: string | null }>(items: T[] = []) => {
    const own = items.filter((b) => b.path === `/programs/${page.slug}`);
    return own.length > 0 ? own : items.filter((b) => !b.path);
  };
  const staff = here(teachers?.items);
  const questions = here(faq?.items);
  const path = facts?.pathway;
  const signUp = `/contact?program=${encodeURIComponent(page.title)}`;
  return (
    <article className="space-y-3">
      <Breadcrumb
        items={[
          { name: t('Trang chủ', 'Home'), path: '/' },
          { name: t('Khóa học', 'Courses'), path: '/programs' },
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
          {page.course.programName} · {t('Cấp', 'Level')} {page.course.level} · {page.course.ageMin}
          –{page.course.ageMax} {t('tuổi', 'years')}
        </p>
      )}
      <PageBody html={page.body} />
      {path && (path.before.length > 0 || path.after.length > 0) && (
        <section aria-labelledby="pathway">
          <h2 id="pathway" className="text-xl font-semibold">
            {t('Lộ trình', 'Learning path')}
          </h2>
          <p>
            {[
              ...path.before,
              `${page.title} (${t('khóa này', 'this course')})`,
              ...path.after,
            ].join(' → ')}
          </p>
        </section>
      )}
      {facts && facts.plans.length > 0 && (
        <section aria-labelledby="fees">
          <h2 id="fees" className="text-xl font-semibold">
            {t('Học phí', 'Tuition')}
          </h2>
          {facts.plans.map((p) => (
            <p key={p.name}>
              {p.name}: {p.amount.toLocaleString('vi-VN')} đ
              {p.unit === 'SESSION' ? t('/buổi', '/session') : ''}
            </p>
          ))}
        </section>
      )}
      {facts && facts.classes.length > 0 && (
        <section aria-labelledby="classes">
          <h2 id="classes" className="text-xl font-semibold">
            {t('Lớp sắp khai giảng', 'Upcoming classes')}
          </h2>
          {facts.classes.map((c) => (
            <p key={`${c.className}-${c.startDate}`}>
              {c.startDate.split('-').reverse().join('/')} · {c.className} · {c.branchName}
            </p>
          ))}
        </section>
      )}
      {staff.length > 0 && (
        <section aria-labelledby="teachers">
          <h2 id="teachers" className="mb-3 text-xl font-semibold">
            {t('Đội ngũ giáo viên', 'Our teachers')}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {staff.map((b) => (
              <BlockCard key={b.id} block={b} />
            ))}
          </div>
        </section>
      )}
      {questions.length > 0 && (
        <section aria-labelledby="faq">
          <h2 id="faq" className="text-xl font-semibold">
            {t('Câu hỏi thường gặp', 'Frequently asked questions')}
          </h2>
          {questions.map((b) => (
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
        {t('Đăng ký học thử', 'Book a trial class')}
      </Link>
    </article>
  );
}
