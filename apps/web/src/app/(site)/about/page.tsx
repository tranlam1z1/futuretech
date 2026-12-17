import type { Metadata } from 'next';
import { BlockCard } from '../../../components/block-card';
import { getBlocks, getSite, siteUrl } from '../../../lib/public-api';
import { BLOCK_LABELS } from '../../../lib/showcase';

const SECTIONS = ['TEACHER', 'GALLERY', 'PARTNER'] as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Giới thiệu', alternates: { canonical: `${siteUrl()}/about` } };
}

/** Who we are: the tagline, then teachers, facilities and partners managed in the CMS. */
export default async function Page() {
  const [site, ...lists] = await Promise.all([
    getSite(),
    ...SECTIONS.map((kind) => getBlocks(kind).catch(() => null)),
  ]);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Giới thiệu {site.brandName}</h1>
        {site.tagline && <p className="mt-2 text-muted-foreground">{site.tagline}</p>}
      </div>
      {SECTIONS.map((kind, index) => {
        const items = lists[index]?.items ?? [];
        return (
          items.length > 0 && (
            <section key={kind} className="space-y-3">
              <h2 className="text-xl font-semibold">{BLOCK_LABELS[kind]}</h2>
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
