import type { Metadata } from 'next';
import { LoginFlow } from '../../features/auth/login-flow';

export const metadata: Metadata = { title: 'Đăng nhập', robots: { index: false, follow: false } };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center p-4">
      <h1 className="mb-4 text-center text-2xl font-semibold">Đăng nhập FutureTech</h1>
      <LoginFlow />
    </main>
  );
}
