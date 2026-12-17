export type Locale = 'vi' | 'en';

export const LOCALE_COOKIE = 'ft_lang';

/** Both languages sit at the call site, so no key can lose its translation. */
export const translator = (locale: Locale) => (vi: string, en: string) =>
  locale === 'en' ? en : vi;
