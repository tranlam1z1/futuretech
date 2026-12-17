import { createHash } from 'node:crypto';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PageBody } from '../../../../components/page-body';
import { LeadForm } from '../../../../features/site/lead-form';
import { Breadcrumb, JsonLd } from '../../../../components/seo';
import { getBranches, getPage, siteUrl } from '../../../../lib/public-api';
import { pageMetadata } from '../../../../lib/seo';
import { getT } from '../../../../lib/locale';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page || page.kind !== 'PAGE') return {};
  return pageMetadata(page, `/p/${page.slug}`);
}

/**
 * A/B test: publishing `lp-x-b` beside `lp-x` shows each version to half of the visitors of `lp-x`.
 * The lead records which one it came from.
 * shortcut: split by address and browser, no cookie; a visitor who changes network may switch.
 */
async function abPick(slug: string) {
  const other = await getPage(`${slug}-b`);
  if (other?.kind !== 'PAGE') return null;
  const h = await headers();
  const visitor = `${slug}|${h.get('x-forwarded-for')}|${h.get('user-agent')}`;
  const isB = createHash('sha256').update(visitor).digest()[0]! % 2 === 1;
  return { page: isB ? other : null, variant: isB ? other.slug : slug };
}

export default async function Page({ params }: Props) {
  let page = await getPage((await params).slug);
  if (!page || page.kind !== 'PAGE') notFound();
  const { slug } = page;
  const ab = slug.startsWith('lp-') && !slug.endsWith('-b') ? await abPick(slug) : null;
  page = ab?.page ?? page;
  const t = await getT();
  // Pages whose address starts with `lp-` are campaign landing pages with a sign-up form.
  const branches = slug.startsWith('lp-') ? await getBranches() : null;
  return (
    <article className="space-y-3">
      <Breadcrumb
        items={[
          { name: t('Trang chủ', 'Home'), path: '/' },
          { name: page.title, path: `/p/${slug}` },
        ]}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: page.title,
          headline: page.title,
          description: page.summary ?? undefined,
          url: `${siteUrl()}/p/${slug}`,
        }}
      />
      <h1 className="text-2xl font-semibold">{page.title}</h1>
      <PageBody html={page.body} />
      {branches && branches.items.length > 0 && (
        <section aria-labelledby="register">
          <h2 id="register" className="mb-3 text-xl font-semibold">
            {t('Đăng ký tư vấn, học thử', 'Ask for advice or book a trial class')}
          </h2>
          <LeadForm branches={branches.items} variant={ab?.variant} />
        </section>
      )}
    </article>
  );
}
