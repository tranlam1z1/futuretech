import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseCard } from '../../components/course-card';
import { PageBody } from '../../components/page-body';
import { LeadForm } from '../../features/site/lead-form';
import { BlockCard } from '../../components/block-card';
import { getBlocks, getBranches, getPage, getSite, listPages, siteUrl } from '../../lib/public-api';
import { getT } from '../../lib/locale';

const FEATURED = 3;

export function generateMetadata(): Metadata {
  return { alternates: { canonical: siteUrl() } };
}

export default async function HomePage() {
  const t = await getT();
  const [site, home, courses, posts, branches, banners, voices] = await Promise.all([
    getSite(),
    getPage('home'),
    listPages('COURSE', 1, 50),
    listPages('POST', 1, FEATURED),
    getBranches(),
    getBlocks('BANNER'),
    getBlocks('TESTIMONIAL'),
  ]);
  if (!site) notFound();
  return (
    <div className="space-y-8">
      {banners && banners.items.length > 0 && (
        <section aria-label="Nổi bật" className="grid gap-4">
          {banners.items.slice(0, 2).map((b) => (
            <BlockCard key={b.id} block={b} />
          ))}
        </section>
      )}
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold">
          {home?.kind === 'PAGE'
            ? home.title
            : (site.tagline ??
              t(
                'Công nghệ, lập trình và Robotics cho trẻ em',
                'Technology, coding and robotics for children',
              ))}
        </h1>
        {home?.kind === 'PAGE' ? (
          <PageBody html={home.body} />
        ) : (
          <p className="max-w-3xl text-muted-foreground">
            {site.brandName}{' '}
            {t(
              'đào tạo công nghệ, lập trình và Robotics cho trẻ từ 5 đến 18 tuổi.',
              'teaches technology, coding and robotics to children aged 5 to 18.',
            )}
          </p>
        )}
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          {t('Đăng ký tư vấn', 'Get advice')}
        </Link>
      </section>
      {courses && courses.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="featured">
          <h2 id="featured" className="text-xl font-semibold">
            {t('Khóa học', 'Courses')}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {courses.items.slice(0, FEATURED).map((c) => (
              <CourseCard key={c.slug} page={c} />
            ))}
          </div>
          <Link
            href="/programs"
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            {t('Xem tất cả khóa học', 'See all courses')}
          </Link>
        </section>
      )}
      {posts && posts.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="news">
          <h2 id="news" className="text-xl font-semibold">
            {t('Tin mới', 'Latest news')}
          </h2>
          <ul className="space-y-1">
            {posts.items.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/blog/${p.slug}`}
                  className="inline-flex min-h-11 items-center text-primary underline"
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {voices && voices.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="voices">
          <h2 id="voices" className="text-xl font-semibold">
            {t('Phụ huynh, học viên nói gì', 'What parents and students say')}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {voices.items.slice(0, 3).map((b) => (
              <BlockCard key={b.id} block={b} />
            ))}
          </div>
        </section>
      )}
      {branches && branches.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="quick">
          <h2 id="quick" className="text-xl font-semibold">
            {t('Đăng ký tư vấn nhanh', 'Quick sign-up')}
          </h2>
          <LeadForm
            branches={branches.items}
            programs={courses?.items.map((c) => c.title) ?? []}
            quick
          />
        </section>
      )}
    </div>
  );
}
