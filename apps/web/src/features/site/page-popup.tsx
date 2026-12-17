'use client';

import { useT } from './locale';
import type { BlockView } from '@futuretech/contracts';
import { Button, Dialog } from '@futuretech/ui';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';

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
  const [fired, setFired] = useState('');
  const fits = items.filter((i) => !i.path || i.path === path);
  const open = fits.find((i) => i.path) ?? fits[0];
  const id = open?.id;
  const trigger = open?.trigger;
  useEffect(() => {
    if (!id) return;
    // Keyed by page and popup: a new page starts waiting again.
    const fire = () => setFired(`${path}:${id}`);
    if (trigger === 'SCROLL') {
      const check = () => {
        const room = document.documentElement.scrollHeight - window.innerHeight;
        if (room > 0 && window.scrollY >= room / 2) fire();
      };
      window.addEventListener('scroll', check, { passive: true });
      return () => window.removeEventListener('scroll', check);
    }
    if (trigger === 'EXIT') {
      const leave = (event: MouseEvent) => {
        if (event.clientY <= 0) fire();
      };
      document.documentElement.addEventListener('mouseleave', leave);
      return () => document.documentElement.removeEventListener('mouseleave', leave);
    }
  }, [path, id, trigger]);
  const waiting = (trigger === 'SCROLL' || trigger === 'EXIT') && fired !== `${path}:${id}`;
  if (
    !inBrowser ||
    !open ||
    waiting ||
    closed.includes(open.id) ||
    sessionStorage.getItem(seen(open.id))
  ) {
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
