import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlockCard } from '../../../../components/block-card';
import { JobForm } from '../../../../features/site/job-form';
import { getBlocks } from '../../../../lib/public-api';
import { BLOCK_LABELS, SECTIONS } from '../../../../lib/showcase';

type Props = { params: Promise<{ section: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const kind = SECTIONS[(await params).section];
  return kind ? { title: BLOCK_LABELS[kind] } : {};
}

export default async function Page({ params }: Props) {
  const kind = SECTIONS[(await params).section];
  if (!kind) notFound();
  const blocks = await getBlocks(kind);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{BLOCK_LABELS[kind]}</h1>
      {!blocks?.items.length && (
        <p className="text-muted-foreground">Nội dung đang được cập nhật.</p>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {blocks?.items.map((b) => (
          <BlockCard key={b.id} block={b} />
        ))}
      </div>
      {kind === 'JOB' && <JobForm />}
    </div>
  );
}
