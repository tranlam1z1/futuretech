import type { Metadata } from 'next';
import { StudentEnter } from '../../../features/portal/student-enter';

export const metadata: Metadata = { title: 'Vào lớp', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center p-4">
      <h1 className="mb-4 text-center text-2xl font-semibold">Chào em!</h1>
      <StudentEnter />
    </main>
  );
}
