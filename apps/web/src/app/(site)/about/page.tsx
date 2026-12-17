import type { Metadata } from 'next';
import { BlockCard } from '../../../components/block-card';
import { getBlocks, getSite, siteUrl } from '../../../lib/public-api';
import { BLOCK_LABELS, BLOCK_LABELS_EN } from '../../../lib/showcase';
import { getT } from '../../../lib/locale';

const SECTIONS = ['TEACHER', 'GALLERY', 'PARTNER'] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Giới thiệu', 'About us'), alternates: { canonical: `${siteUrl()}/about` } };
}

/** Who we are: the tagline, then teachers, facilities and partners managed in the CMS. */
export default async function Page() {
  const t = await getT();
  const [site, ...lists] = await Promise.all([
    getSite(),
    ...SECTIONS.map((kind) => getBlocks(kind).catch(() => null)),
  ]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">
          {t('Giới thiệu', 'About')} {site.brandName}
        </h1>
        {site.tagline && <p className="mt-2 text-muted-foreground">{site.tagline}</p>}
      </div>
      {SECTIONS.map((kind, index) => {
        const items = lists[index]?.items ?? [];
        return (
          items.length > 0 && (
            <section key={kind} className="space-y-3">
              <h2 className="text-xl font-semibold">
                {t(BLOCK_LABELS[kind], BLOCK_LABELS_EN[kind])}
              </h2>
              <div className="grid gap-4 md:grid-cols-3">
                {items.map((b) => (
                  <BlockCard key={b.id} block={b} />
                ))}
              </div>
            </section>
          )
        );
      })}
    </div>
  );
}
