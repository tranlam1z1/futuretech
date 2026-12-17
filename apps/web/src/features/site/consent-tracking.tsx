'use client';

import { useT } from './locale';
import { Button } from '@futuretech/ui';
import { useEffect, useSyncExternalStore } from 'react';

const KEY = 'ft_cookie_consent';
const EVENT = 'ft-consent';
type Tracking = { ga4?: string; gtm?: string; metaPixel?: string; tiktokPixel?: string };

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
const choice = () => localStorage.getItem(KEY);

function add(attributes: Record<string, string>, text?: string) {
  const script = document.createElement('script');
  script.setAttribute('data-tracking', '');
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  if (text) script.text = text;
  document.head.appendChild(script);
}

/** Ids were checked on save and again here: nothing but a well-formed id reaches a script. */
const GA = /^G-[A-Z0-9]{4,12}$/;
const GTM = /^GTM-[A-Z0-9]{4,10}$/;
const PIXEL = /^\d{8,20}$/;
const TIKTOK = /^[A-Z0-9]{10,30}$/;

function load({ ga4, gtm, metaPixel, tiktokPixel }: Tracking) {
  if (document.head.querySelector('script[data-tracking]')) return;
  if (ga4 && GA.test(ga4)) {
    add({ async: '', src: `https://www.googletagmanager.com/gtag/js?id=${ga4}` });
    add(
      {},
      `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga4}',{anonymize_ip:true});`,
    );
  }
  if (gtm && GTM.test(gtm)) {
    add(
      {},
      `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`,
    );
  }
  if (metaPixel && PIXEL.test(metaPixel)) {
    add(
      {},
      `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixel}');fbq('track','PageView');`,
    );
  }
  if (tiktokPixel && TIKTOK.test(tiktokPixel)) {
    // The loader TikTok documents, reduced to the queue and the page view.
    add(
      {},
      `window.TiktokAnalyticsObject='ttq';window.ttq=window.ttq||[];ttq._i=ttq._i||{};ttq._i['${tiktokPixel}']=[];ttq._t=ttq._t||{};ttq._t['${tiktokPixel}']=Date.now();ttq.push(['page']);`,
    );
    add({
      async: '',
      src: `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${tiktokPixel}&lib=ttq`,
    });
  }
}

/**
 * Analytics and ad pixels load only when an id is set and the visitor agreed. Nothing here
 * ever receives a name, phone number or email.
 */
export function ConsentTracking({ tracking }: { tracking: Tracking }) {
  const t = useT();
  const saved = useSyncExternalStore(subscribe, choice, () => 'unknown');
  const any = !!(tracking.ga4 || tracking.gtm || tracking.metaPixel || tracking.tiktokPixel);
  useEffect(() => {
    if (any && saved === 'granted') load(tracking);
  }, [any, saved, tracking]);
  if (!any || saved !== null) return null;
  const decide = (value: 'granted' | 'denied') => {
    localStorage.setItem(KEY, value);
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <section
      role="region"
      aria-label="Cookie"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface p-4 shadow"
    >
      <p className="mb-3 text-sm">
        {t(
          'Chúng tôi dùng cookie phân tích và quảng cáo để hiểu cách bạn dùng website. Bạn có thể từ chối, website vẫn dùng bình thường.',
          'We use analytics and advertising cookies to understand how you use this site. You can decline and the site still works.',
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => decide('granted')}>{t('Đồng ý', 'Accept')}</Button>
        <Button variant="outline" onClick={() => decide('denied')}>
          {t('Từ chối', 'Decline')}
        </Button>
      </div>
    </section>
  );
}

/** Withdraws or changes the choice: the page reloads so loaded tools are gone, then asks again. */
export function CookieSettings({ tracking }: { tracking: Tracking }) {
  const t = useT();
  const { ga4, gtm, metaPixel, tiktokPixel } = tracking;
  if (!ga4 && !gtm && !metaPixel && !tiktokPixel) return null;
  return (
    <Button
      variant="outline"
      onClick={() => {
        localStorage.removeItem(KEY);
        window.dispatchEvent(new Event(EVENT));
        window.location.reload();
      }}
    >
      {t('Cài đặt cookie', 'Cookie settings')}
    </Button>
  );
}
