import { cookies } from 'next/headers';
import { type Locale, LOCALE_COOKIE, translator } from './i18n';

export async function getLocale(): Promise<Locale> {
  return (await cookies()).get(LOCALE_COOKIE)?.value === 'en' ? 'en' : 'vi';
}

export const getT = async () => translator(await getLocale());
