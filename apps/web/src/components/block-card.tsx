'use client';

import { useT } from '../features/site/locale';
import type { BlockView } from '@futuretech/contracts';

/** Only the video id is taken from the link, so nothing else reaches the frame address. */
const YOUTUBE =
  /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&].*)?$/;

const TIKTOK = /^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/video\/(\d{8,25})(?:[?&/].*)?$/;

export function BlockCard({ block }: { block: BlockView }) {
  const t = useT();
  const youtube = block.link ? YOUTUBE.exec(block.link)?.[1] : undefined;
  const tiktok = block.link ? TIKTOK.exec(block.link)?.[1] : undefined;
  const src = block.mediaId ? `/api/v1/public/media/${block.mediaId}` : null;
  return (
    <article className="space-y-2 rounded-lg border border-border bg-surface p-4">
      {src &&
        (block.mediaType?.startsWith('video/') ? (
          <video src={src} controls preload="metadata" className="w-full rounded-md">
            <track kind="captions" />
          </video>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- signed redirect, not optimisable
          <img
            src={src}
            alt={block.mediaAlt ?? ''}
            loading="lazy"
            className="aspect-video w-full rounded-md object-cover"
          />
        ))}
      {youtube && (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtube}`}
          title={block.title}
          loading="lazy"
          allow="encrypted-media; picture-in-picture; fullscreen"
          className="aspect-video w-full rounded-md"
        />
      )}
      {tiktok && (
        <iframe
          src={`https://www.tiktok.com/player/v1/${tiktok}`}
          title={block.title}
          loading="lazy"
          allow="encrypted-media; fullscreen"
          className="mx-auto aspect-[9/16] w-full max-w-xs rounded-md"
        />
      )}
      <h3 className="font-semibold">{block.title}</h3>
      {block.body && <p className="text-sm whitespace-pre-line">{block.body}</p>}
      {block.link && !youtube && !tiktok && (
        <a href={block.link} className="inline-flex min-h-11 items-center text-primary underline">
          {t('Xem thêm', 'Read more')}
        </a>
      )}
    </article>
  );
}
