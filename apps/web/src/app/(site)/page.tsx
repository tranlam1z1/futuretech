import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseCard } from '../../components/course-card';
import { PageBody } from '../../components/page-body';
import { getPage, getSite, listPages } from '../../lib/public-api';

const FEATURED = 3;

export default async function HomePage() {
  const [site, home, courses] = await Promise.all([
    getSite(),
    getPage('home'),
    listPages('COURSE', 1, FEATURED),
  ]);
  if (!site) notFound();
  return (
    <div className="space-y-8">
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
            {courses.items.map((c) => (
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
    </div>
  );
}
