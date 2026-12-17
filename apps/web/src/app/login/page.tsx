import type { Metadata } from 'next';
import { LoginFlow } from '../../features/auth/login-flow';
import { LanguageToggle, LocaleProvider } from '../../features/site/locale';
import { getLocale, getT } from '../../lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('Đăng nhập', 'Sign in'), robots: { index: false, follow: false } };
}

export default async function LoginPage() {
  const locale = await getLocale();
  const t = await getT();
  return (
    <LocaleProvider locale={locale}>
      <main
        lang={locale}
        className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center p-4"
      >
        <h1 className="mb-4 text-center text-2xl font-semibold">
          {t('Đăng nhập FutureTech', 'Sign in to FutureTech')}
        </h1>
        <LoginFlow />
        <div className="mt-4 flex justify-center">
          <LanguageToggle />
        </div>
      </main>
    </LocaleProvider>
  );
}
