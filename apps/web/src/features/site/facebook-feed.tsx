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

/** Latest videos of the profile in the settings link; loaded only when asked, like Facebook. */
export function TikTokFeed({ url }: { url: string }) {
  const [shown, setShown] = useState(false);
  const t = useT();
  const handle = /tiktok\.com\/(@[\w.]+)/.exec(url)?.[1];
  // A short or non-profile link has no handle to embed.
  if (!handle) return null;
  if (!shown) {
    return (
      <Button variant="outline" onClick={() => setShown(true)}>
        {t('Xem video TikTok (tải từ TikTok)', 'Show TikTok videos (loads from TikTok)')}
      </Button>
    );
  }
  return (
    <iframe
      title={t('Video trên TikTok', 'TikTok videos')}
      src={`https://www.tiktok.com/embed/${handle}`}
      className="h-[500px] w-full max-w-[340px] rounded-lg border border-border"
    />
  );
}
