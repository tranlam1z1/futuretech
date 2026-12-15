'use client';

import { downloadSchema, type VersionView } from '@futuretech/contracts';
import { Button, FormError } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';

export type Item = VersionView['items'][number];

/** Files open through a short-lived URL asked for at click time. */
function FileLink({ item }: { item: Item }) {
  const open = useMutation({
    mutationFn: async () => {
      const { url } = await apiGet(`/resources/${item.resourceId}/download`, downloadSchema);
      window.open(url, '_blank', 'noopener,noreferrer');
    },
  });
  return (
    <>
      <Button variant="outline" onClick={() => open.mutate()}>
        Mở {item.title}
      </Button>
      <FormError message={open.error?.message} />
    </>
  );
}

export function ItemList({ items }: { items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-3">
      {items.map((item, index) => (
        <li key={index}>
          {item.kind === 'YOUTUBE' && item.youtubeId && (
            <iframe
              title={item.title}
              src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}`}
              className="aspect-video w-full max-w-2xl rounded-md"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          )}
          {item.kind === 'LINK' && item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-primary underline"
            >
              {item.title}
            </a>
          )}
          {item.kind === 'FILE' && <FileLink item={item} />}
        </li>
      ))}
    </ul>
  );
}
