import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@futuretech/ui';
import { dayKey } from '../../../lib/time';
import { listPages } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Tin tức' };

const PAGE_SIZE = 12;

type Props = { searchParams: Promise<{ page?: string; category?: string; tag?: string }> };

export default async function Page({ searchParams }: Props) {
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
      <h1 className="mb-4 text-2xl font-semibold">Tin tức</h1>
      {!posts || posts.items.length === 0 ? (
        <p className="text-muted-foreground">Chưa có bài viết nào.</p>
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
                {p.tags?.map((t) => (
                  <Link key={t} href={`/blog?tag=${encodeURIComponent(t)}`} className={link}>
                    #{t}
                  </Link>
                ))}
              </p>
            </Card>
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Phân trang" className="mt-4 flex items-center gap-4 text-sm">
          {page > 1 && (
            <Link href={`/blog?page=${page - 1}${keep}`} className={link}>
              Trang trước
            </Link>
          )}
          <span>
            Trang {page}/{pages}
          </span>
          {page < pages && (
            <Link href={`/blog?page=${page + 1}${keep}`} className={link}>
              Trang sau
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
