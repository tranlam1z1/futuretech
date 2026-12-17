import type { Metadata } from 'next';
import { PageBody } from '../../../components/page-body';
import { FacebookFeed, TikTokFeed } from '../../../features/site/facebook-feed';
import { LeadForm } from '../../../features/site/lead-form';
import {
  getBranches,
  getPage,
  getSchedule,
  getSite,
  getTrialSlots,
  listPages,
  siteUrl,
} from '../../../lib/public-api';
import { getT } from '../../../lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Liên hệ', 'Contact'), alternates: { canonical: `${siteUrl()}/contact` } };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ program?: string; class?: string }>;
}) {
  const t = await getT();
  const { program, class: classId } = await searchParams;
  const [site, branches, intro, courses, slots, schedule] = await Promise.all([
    getSite(),
    getBranches(),
    getPage('contact'),
    listPages('COURSE', 1, 50),
    // Sign-up must still work when the trial times cannot be read.
    getTrialSlots().catch(() => null),
    getSchedule().catch(() => null),
  ]);
  const zalo = site.social.zalo;
  const facebook = site.social.facebook;
  const messenger = site.social.messenger;
  const tiktok = site.social.tiktok;
  const action =
    'inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm hover:bg-muted';
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">
        {t('Liên hệ và đăng ký tư vấn', 'Contact us and ask for advice')}
      </h1>
      {intro?.kind === 'PAGE' && <PageBody html={intro.body} />}
      <section className="space-y-1 text-sm" aria-label={t('Thông tin liên hệ', 'Contact details')}>
        {site.phone && (
          <p>
            {t('Điện thoại', 'Phone')}: {site.phone}
          </p>
        )}
        {site.email && <p>Email: {site.email}</p>}
        {site.address && (
          <p>
            {t('Địa chỉ', 'Address')}: {site.address}
          </p>
        )}
        {(site.phone || zalo || facebook || messenger) && (
          <p className="flex flex-wrap gap-2 py-1">
            {site.phone && (
              <a href={`tel:${site.phone.replace(/[^+\d]/g, '')}`} className={action}>
                {t('Gọi hotline', 'Call the hotline')}
              </a>
            )}
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener noreferrer" className={action}>
                {t('Nhắn Zalo', 'Message on Zalo')}
              </a>
            )}
            {messenger && (
              <a href={messenger} target="_blank" rel="noopener noreferrer" className={action}>
                {t('Nhắn Messenger', 'Message on Messenger')}
              </a>
            )}
            {facebook && (
              <a href={facebook} target="_blank" rel="noopener noreferrer" className={action}>
                Facebook
              </a>
            )}
          </p>
        )}
        {site.address && (
          // shortcut: keyless embed by address; switch to the Maps Embed API if Google limits it.
          <iframe
            title={t('Bản đồ trung tâm', 'Centre map')}
            src={`https://www.google.com/maps?q=${encodeURIComponent(site.address)}&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-72 w-full rounded-lg border border-border"
          />
        )}
        {site.mapUrl && (
          <a
            href={site.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            {t('Xem bản đồ', 'View map')}
          </a>
        )}
      </section>
      {branches && branches.items.length > 0 && (
        <section aria-labelledby="branches">
          <h2 id="branches" className="mb-3 text-xl font-semibold">
            {t('Các cơ sở', 'Our branches')}
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {branches.items.map((b) => (
              <li key={b.code} className="rounded-lg border border-border bg-surface p-4 text-sm">
                <p className="font-semibold">{b.name}</p>
                {b.address && (
                  <>
                    <p>{b.address}</p>
                    <a
                      href={`https://www.google.com/maps?q=${encodeURIComponent(b.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center text-primary underline"
                    >
                      {t('Chỉ đường', 'Directions')}
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {facebook && <FacebookFeed url={facebook} />}
      {tiktok && <TikTokFeed url={tiktok} />}
      <section aria-labelledby="register">
        <h2 id="register" className="mb-3 text-xl font-semibold">
          {t('Để lại thông tin', 'Leave your details')}
        </h2>
        {branches && branches.items.length > 0 ? (
          <LeadForm
            branches={branches.items}
            programs={courses?.items.map((c) => c.title) ?? []}
            defaultProgram={program}
            slots={slots?.items}
            classes={schedule?.items}
            defaultClass={classId}
          />
        ) : (
          <p className="text-muted-foreground">
            {t(
              'Hiện chưa mở nhận đăng ký trực tuyến. Vui lòng gọi điện thoại để được tư vấn.',
              'Online sign-up is not open yet. Please call us.',
            )}
          </p>
        )}
      </section>
    </div>
  );
}
