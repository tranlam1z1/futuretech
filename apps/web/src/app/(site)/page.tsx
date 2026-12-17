import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseCard } from '../../components/course-card';
import { PageBody } from '../../components/page-body';
import { LeadForm } from '../../features/site/lead-form';
import { BlockCard } from '../../components/block-card';
import { getBlocks, getBranches, getPage, getSite, listPages } from '../../lib/public-api';

const FEATURED = 3;

export default async function HomePage() {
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
            : (site.tagline ?? 'Công nghệ, lập trình và Robotics cho trẻ em')}
        </h1>
        {home?.kind === 'PAGE' ? (
          <PageBody html={home.body} />
        ) : (
          <p className="max-w-3xl text-muted-foreground">
            {site.brandName} đào tạo công nghệ, lập trình và Robotics cho trẻ từ 5 đến 18 tuổi.
          </p>
        )}
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Đăng ký tư vấn
        </Link>
      </section>
      {courses && courses.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="featured">
          <h2 id="featured" className="text-xl font-semibold">
            Khóa học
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
            Xem tất cả khóa học
          </Link>
        </section>
      )}
      {posts && posts.items.length > 0 && (
        <section className="space-y-3" aria-labelledby="news">
          <h2 id="news" className="text-xl font-semibold">
            Tin mới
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
            Phụ huynh, học viên nói gì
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
            Đăng ký tư vấn nhanh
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
