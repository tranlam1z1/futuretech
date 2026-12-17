'use client';

import { Button } from '@futuretech/ui';
import { createContext, type ReactNode, useContext } from 'react';
import { type Locale, LOCALE_COOKIE, translator } from '../../lib/i18n';

const LocaleContext = createContext<Locale>('vi');

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const useT = () => translator(useContext(LocaleContext));

/** For server components that cannot call the hook themselves. */
export function Text({ vi, en }: { vi: string; en: string }) {
  return useT()(vi, en);
}

export function Labelled({
  vi,
  en,
  className,
  children,
}: {
  vi: string;
  en: string;
  className: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <nav aria-label={t(vi, en)} className={className}>
      {children}
    </nav>
  );
}

export function LanguageToggle() {
  const locale = useContext(LocaleContext);
  const next = locale === 'en' ? 'vi' : 'en';
  return (
    <Button
      variant="outline"
      lang={next}
      onClick={() => {
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        window.location.reload();
      }}
    >
      {next === 'vi' ? 'Tiếng Việt' : 'English'}
    </Button>
  );
}
