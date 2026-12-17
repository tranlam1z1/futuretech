import type { Metadata } from 'next';
import { PageBody } from '../../../components/page-body';
import { FacebookFeed } from '../../../features/site/facebook-feed';
import { LeadForm } from '../../../features/site/lead-form';
import { getBranches, getPage, getSite, getTrialSlots, listPages } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Liên hệ' };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ program?: string }>;
}) {
  const { program } = await searchParams;
  const [site, branches, intro, courses, slots] = await Promise.all([
    getSite(),
    getBranches(),
    getPage('contact'),
    listPages('COURSE', 1, 50),
    // Sign-up must still work when the trial times cannot be read.
    getTrialSlots().catch(() => null),
  ]);
  const zalo = site.social.zalo;
  const facebook = site.social.facebook;
  const messenger = site.social.messenger;
  const action =
    'inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm hover:bg-muted';
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Liên hệ và đăng ký tư vấn</h1>
      {intro?.kind === 'PAGE' && <PageBody html={intro.body} />}
      <section className="space-y-1 text-sm" aria-label="Thông tin liên hệ">
        {site.phone && <p>Điện thoại: {site.phone}</p>}
        {site.email && <p>Email: {site.email}</p>}
        {site.address && <p>Địa chỉ: {site.address}</p>}
        {(site.phone || zalo || facebook || messenger) && (
          <p className="flex flex-wrap gap-2 py-1">
            {site.phone && (
              <a href={`tel:${site.phone.replace(/[^+\d]/g, '')}`} className={action}>
                Gọi hotline
              </a>
            )}
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener noreferrer" className={action}>
                Nhắn Zalo
              </a>
            )}
            {messenger && (
              <a href={messenger} target="_blank" rel="noopener noreferrer" className={action}>
                Nhắn Messenger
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
            title="Bản đồ trung tâm"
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
            Xem bản đồ
          </a>
        )}
      </section>
      {branches && branches.items.length > 0 && (
        <section aria-labelledby="branches">
          <h2 id="branches" className="mb-3 text-xl font-semibold">
            Các cơ sở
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
                      Chỉ đường
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {facebook && <FacebookFeed url={facebook} />}
      <section aria-labelledby="register">
        <h2 id="register" className="mb-3 text-xl font-semibold">
          Để lại thông tin
        </h2>
        {branches && branches.items.length > 0 ? (
          <LeadForm
            branches={branches.items}
            programs={courses?.items.map((c) => c.title) ?? []}
            defaultProgram={program}
            slots={slots?.items}
          />
        ) : (
          <p className="text-muted-foreground">
            Hiện chưa mở nhận đăng ký trực tuyến. Vui lòng gọi điện thoại để được tư vấn.
          </p>
        )}
      </section>
    </div>
  );
}
