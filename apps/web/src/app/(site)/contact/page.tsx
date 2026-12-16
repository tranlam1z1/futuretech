import type { Metadata } from 'next';
import { PageBody } from '../../../components/page-body';
import { LeadForm } from '../../../features/site/lead-form';
import { getBranches, getPage, getSite } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Liên hệ' };

export default async function Page() {
  const [site, branches, intro] = await Promise.all([getSite(), getBranches(), getPage('contact')]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Liên hệ và đăng ký tư vấn</h1>
      {intro?.kind === 'PAGE' && <PageBody html={intro.body} />}
      <section className="space-y-1 text-sm" aria-label="Thông tin liên hệ">
        {site.phone && <p>Điện thoại: {site.phone}</p>}
        {site.email && <p>Email: {site.email}</p>}
        {site.address && <p>Địa chỉ: {site.address}</p>}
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
      <section aria-labelledby="register">
        <h2 id="register" className="mb-3 text-xl font-semibold">
          Để lại thông tin
        </h2>
        {branches && branches.items.length > 0 ? (
          <LeadForm branches={branches.items} />
        ) : (
          <p className="text-muted-foreground">
            Hiện chưa mở nhận đăng ký trực tuyến. Vui lòng gọi điện thoại để được tư vấn.
          </p>
        )}
      </section>
    </div>
  );
}
