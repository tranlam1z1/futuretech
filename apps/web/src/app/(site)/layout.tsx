import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ConsentTracking, CookieSettings } from '../../features/site/consent-tracking';
import { ThemeToggle } from '../../components/theme-toggle';
import { SubscribeForm } from '../../features/site/subscribe-form';
import { PagePopup } from '../../features/site/page-popup';
import { getBlocks, getSite } from '../../lib/public-api';
import { LanguageToggle, LocaleProvider } from '../../features/site/locale';
import { getLocale, getT } from '../../lib/locale';

export const dynamic = 'force-dynamic';

const DEFAULT_MENU = [
  { label: 'Khóa học', en: 'Courses', path: '/programs' },
  { label: 'Lịch khai giảng', en: 'Class schedule', path: '/schedule' },
  { label: 'Tin tức', en: 'News', path: '/blog' },
  { label: 'Liên hệ', en: 'Contact', path: '/contact' },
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
  const locale = await getLocale();
  const t = await getT();
  const [site, notices, popups] = await Promise.all([
    getSite(),
    // The site must still open when announcements cannot be read.
    getBlocks('ANNOUNCEMENT').catch(() => null),
    getBlocks('POPUP').catch(() => null),
  ]);
  const menu = site.menu.length > 0 ? site.menu : DEFAULT_MENU;
  const social = Object.entries(site.social).filter(([, url]) => !!url) as [string, string][];
  return (
    <LocaleProvider locale={locale}>
      <div lang={locale} className="flex min-h-dvh flex-col bg-background text-foreground">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-surface focus:p-3"
        >
          {t('Bỏ qua điều hướng', 'Skip navigation')}
        </a>
        <header className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 p-4">
            <Link href="/" className="flex min-h-11 items-center text-lg font-semibold">
              {site.brandName}
            </Link>
            <nav
              aria-label={t('Điều hướng chính', 'Main navigation')}
              className="flex flex-wrap gap-1"
            >
              {menu.map((item) => (
                <Link
                  key={item.path}
                  href={item.path}
                  className="flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {(locale === 'en' && DEFAULT_MENU.find((d) => d.path === item.path)?.en) ||
                    item.label}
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
                  {t('Xem thêm', 'Read more')}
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
            {site.phone && (
              <p>
                {t('Điện thoại', 'Phone')}: {site.phone}
              </p>
            )}
            {site.email && <p>Email: {site.email}</p>}
            {site.footerText && <p className="text-muted-foreground">{site.footerText}</p>}
            <p className="flex flex-wrap gap-x-4">
              {[
                ['/about', t('Giới thiệu', 'About us')],
                ['/c/teachers', t('Giáo viên', 'Teachers')],
                ['/c/faq', t('Câu hỏi thường gặp', 'FAQ')],
                ['/c/gallery', t('Hình ảnh', 'Gallery')],
                ['/c/student-work', t('Sản phẩm học viên', 'Student work')],
                ['/c/testimonials', t('Cảm nhận', 'Testimonials')],
                ['/c/events', t('Sự kiện', 'Events')],
                ['/competitions', t('Cuộc thi', 'Competitions')],
                ['/c/careers', t('Tuyển dụng', 'Careers')],
                ['/c/shop', t('Bộ kit và sách', 'Kits and books')],
                ['/certificates', t('Tra cứu chứng chỉ', 'Check a certificate')],
              ].map(([href, label]) => (
                <Link
                  key={href}
                  href={href!}
                  className="inline-flex min-h-11 items-center underline"
                >
                  {label}
                </Link>
              ))}
            </p>
            <SubscribeForm />
            <ThemeToggle />
            <LanguageToggle />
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
        {(site.social.messenger || site.social.zalo) && (
          <div className="sticky bottom-0 flex justify-end gap-2 p-2">
            {(
              [
                ['Messenger', site.social.messenger],
                ['Zalo', site.social.zalo],
              ] as const
            ).map(
              ([name, url]) =>
                url && (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-sm font-medium shadow focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {t('Chat qua', 'Chat on')} {name}
                  </a>
                ),
            )}
          </div>
        )}
        <ConsentTracking tracking={site.tracking} />
        <PagePopup items={popups?.items ?? []} />
      </div>
    </LocaleProvider>
  );
}
