import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@futuretech/ui';
import { dayKey } from '../../../lib/time';
import { listPages, siteUrl } from '../../../lib/public-api';
import { getT } from '../../../lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Tin tức', 'News'), alternates: { canonical: `${siteUrl()}/blog` } };
}

const PAGE_SIZE = 12;

type Props = { searchParams: Promise<{ page?: string; category?: string; tag?: string }> };

export default async function Page({ searchParams }: Props) {
  const t = await getT();
  const { page: asked, category, tag } = await searchParams;
  const page = Math.max(1, Math.floor(Number(asked)) || 1);
  const posts = await listPages('POST', page, PAGE_SIZE, { category, tag });
  const filter = new URLSearchParams();
  if (category) filter.set('category', category);
  if (tag) filter.set('tag', tag);
  const keep = filter.size > 0 ? `&${filter}` : '';
  const pages = posts ? Math.ceil(posts.total / PAGE_SIZE) : 0;
  const link = 'inline-flex min-h-11 items-center text-primary underline';
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{t('Tin tức', 'News')}</h1>
      {!posts || posts.items.length === 0 ? (
        <p className="text-muted-foreground">{t('Chưa có bài viết nào.', 'No posts yet.')}</p>
      ) : (
        <div className="space-y-4">
          {posts.items.map((p) => (
            <Card key={p.slug}>
              <h2 className="text-lg font-semibold">
                <Link href={`/blog/${p.slug}`} className="text-primary underline">
                  {p.title}
                </Link>
              </h2>
              <p className="text-sm text-muted-foreground">
                {dayKey(p.publishedAt).split('-').reverse().join('/')}
              </p>
              {p.summary && <p className="mt-2 text-sm">{p.summary}</p>}
              <p className="flex flex-wrap gap-x-3 text-sm">
                {p.category && (
                  <Link href={`/blog?category=${encodeURIComponent(p.category)}`} className={link}>
                    {p.category}
                  </Link>
                )}
                {p.tags?.map((name) => (
                  <Link key={name} href={`/blog?tag=${encodeURIComponent(name)}`} className={link}>
                    #{name}
                  </Link>
                ))}
              </p>
            </Card>
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav
          aria-label={t('Phân trang', 'Pagination')}
          className="mt-4 flex items-center gap-4 text-sm"
        >
          {page > 1 && (
            <Link href={`/blog?page=${page - 1}${keep}`} className={link}>
              {t('Trang trước', 'Previous page')}
            </Link>
          )}
          <span>
            {t('Trang', 'Page')} {page}/{pages}
          </span>
          {page < pages && (
            <Link href={`/blog?page=${page + 1}${keep}`} className={link}>
              {t('Trang sau', 'Next page')}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
