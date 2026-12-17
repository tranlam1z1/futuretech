'use client';

import { useT } from './locale';
import { Button } from '@futuretech/ui';
import { useState } from 'react';

/** Loaded only when asked: the plugin lets Facebook see the visitor. */
export function FacebookFeed({ url }: { url: string }) {
  const [shown, setShown] = useState(false);
  const t = useT();
  if (!shown) {
    return (
      <Button variant="outline" onClick={() => setShown(true)}>
        {t(
          'Xem bài đăng trên Fanpage (tải từ Facebook)',
          'Show Fanpage posts (loads from Facebook)',
        )}
      </Button>
    );
  }
  return (
    <iframe
      title={t('Bài đăng trên Fanpage', 'Fanpage posts')}
      src={`https://www.facebook.com/plugins/page.php?tabs=timeline&width=340&height=500&href=${encodeURIComponent(url)}`}
      className="h-[500px] w-full max-w-[340px] rounded-lg border border-border"
    />
  );
}
