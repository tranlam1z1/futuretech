import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlockCard } from '../../../../components/block-card';
import { JobForm } from '../../../../features/site/job-form';
import { getBlocks, siteUrl } from '../../../../lib/public-api';
import { BLOCK_LABELS, BLOCK_LABELS_EN, SECTIONS } from '../../../../lib/showcase';
import { getT } from '../../../../lib/locale';

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  const kind = SECTIONS[section];
  const t = await getT();
  return kind
    ? {
        title: t(BLOCK_LABELS[kind], BLOCK_LABELS_EN[kind]),
        alternates: { canonical: `${siteUrl()}/c/${section}` },
      }
    : {};
}

export default async function Page({ params }: Props) {
  const t = await getT();
  const kind = SECTIONS[(await params).section];
  if (!kind) notFound();
  const blocks = await getBlocks(kind);
  // An album is the media folder the pictures were uploaded to.
  const albums = [...new Set(blocks?.items.map((b) => b.mediaFolder ?? ''))];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t(BLOCK_LABELS[kind], BLOCK_LABELS_EN[kind])}</h1>
      {!blocks?.items.length && (
        <p className="text-muted-foreground">
          {t('Nội dung đang được cập nhật.', 'This content is being updated.')}
        </p>
      )}
      {albums.map((album) => (
        <section key={album} className="space-y-3">
          {album && <h2 className="text-xl font-semibold">{album}</h2>}
          <div className="grid gap-4 md:grid-cols-3">
            {blocks?.items
              .filter((b) => (b.mediaFolder ?? '') === album)
              .map((b) => (
                <BlockCard key={b.id} block={b} />
              ))}
          </div>
        </section>
      ))}
      {kind === 'JOB' && <JobForm />}
    </div>
  );
}
