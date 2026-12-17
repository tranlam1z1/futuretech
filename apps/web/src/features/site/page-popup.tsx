'use client';

import { useT } from './locale';
import type { BlockView } from '@futuretech/contracts';
import { Button, Dialog } from '@futuretech/ui';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';

const seen = (id: string) => `popup:${id}`;

/** One popup per page, once per visit: closing it is remembered until the tab is closed. */
export function PagePopup({ items }: { items: BlockView[] }) {
  const path = usePathname();
  const t = useT();
  // False while rendering on the server: it cannot know what this visitor has closed.
  const inBrowser = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [closed, setClosed] = useState<string[]>([]);
  const fits = items.filter((i) => !i.path || i.path === path);
  const open = fits.find((i) => i.path) ?? fits[0];
  if (!inBrowser || !open || closed.includes(open.id) || sessionStorage.getItem(seen(open.id))) {
    return null;
  }
  const close = () => {
    sessionStorage.setItem(seen(open.id), '1');
    setClosed([...closed, open.id]);
  };
  return (
    <Dialog title={open.title} onClose={close}>
      <p className="whitespace-pre-line">{open.body}</p>
      <div className="mt-3 flex justify-end gap-2">
        {open.link && (
          <a
            href={open.link}
            onClick={close}
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            {t('Xem thêm', 'Read more')}
          </a>
        )}
        <Button variant="outline" onClick={close}>
          {t('Đóng', 'Close')}
        </Button>
      </div>
    </Dialog>
  );
}
