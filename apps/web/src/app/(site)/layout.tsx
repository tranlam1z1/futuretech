import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ConsentTracking, CookieSettings } from '../../features/site/consent-tracking';
import { ThemeToggle } from '../../components/theme-toggle';
import { SubscribeForm } from '../../features/site/subscribe-form';
import { PagePopup } from '../../features/site/page-popup';
import { getBlocks, getSite } from '../../lib/public-api';

export const dynamic = 'force-dynamic';

const DEFAULT_MENU = [
  { label: 'Khóa học', path: '/programs' },
  { label: 'Lịch khai giảng', path: '/schedule' },
  { label: 'Tin tức', path: '/blog' },
  { label: 'Liên hệ', path: '/contact' },
];

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    title: { default: site.brandName, template: `%s · ${site.brandName}` },
    description: site.tagline ?? 'Đào tạo công nghệ, lập trình và Robotics cho trẻ em',
    verification: { google: site.tracking.googleVerification },
  };
}

export default async function Layout({ children }: { children: ReactNode }) {
  const [site, notices, popups] = await Promise.all([
    getSite(),
    // The site must still open when announcements cannot be read.
    getBlocks('ANNOUNCEMENT').catch(() => null),
    getBlocks('POPUP').catch(() => null),
  ]);
  const menu = site.menu.length > 0 ? site.menu : DEFAULT_MENU;
  const social = Object.entries(site.social).filter(([, url]) => !!url) as [string, string][];
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-surface focus:p-3"
      >
        Bỏ qua điều hướng
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 p-4">
          <Link href="/" className="flex min-h-11 items-center text-lg font-semibold">
            {site.brandName}
          </Link>
          <nav aria-label="Điều hướng chính" className="flex flex-wrap gap-1">
            {menu.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                className="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {notices?.items
        .filter((n) => !n.path)
        .slice(0, 2)
        .map((n) => (
          <p key={n.id} className="border-b border-border bg-muted p-3 text-center text-sm">
            <strong>{n.title}</strong> {n.body}{' '}
            {n.link && (
              <a href={n.link} className="text-primary underline">
                Xem thêm
              </a>
            )}
          </p>
        ))}
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 p-4 md:py-8">
        {children}
      </main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto max-w-5xl space-y-1 p-4 text-sm">
          <p className="font-semibold">{site.brandName}</p>
          {site.address && <p>{site.address}</p>}
          {site.phone && <p>Điện thoại: {site.phone}</p>}
          {site.email && <p>Email: {site.email}</p>}
          {site.footerText && <p className="text-muted-foreground">{site.footerText}</p>}
          <p className="flex flex-wrap gap-x-4">
            {[
              ['/about', 'Giới thiệu'],
              ['/c/teachers', 'Giáo viên'],
              ['/c/faq', 'Câu hỏi thường gặp'],
              ['/c/gallery', 'Hình ảnh'],
              ['/c/student-work', 'Sản phẩm học viên'],
              ['/c/testimonials', 'Cảm nhận'],
              ['/c/events', 'Sự kiện'],
              ['/c/careers', 'Tuyển dụng'],
              ['/c/shop', 'Bộ kit và sách'],
              ['/certificates', 'Tra cứu chứng chỉ'],
            ].map(([href, label]) => (
              <Link key={href} href={href!} className="inline-flex min-h-11 items-center underline">
                {label}
              </Link>
            ))}
          </p>
          <SubscribeForm />
          <ThemeToggle />
          <CookieSettings tracking={site.tracking} />
          {social.length > 0 && (
            <p className="flex flex-wrap gap-x-4">
              {social.map(([name, url]) => (
                <a
                  key={name}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-primary underline"
                >
                  {name}
                </a>
              ))}
            </p>
          )}
        </div>
      </footer>
      <ConsentTracking tracking={site.tracking} />
      <PagePopup items={popups?.items ?? []} />
    </div>
  );
}
