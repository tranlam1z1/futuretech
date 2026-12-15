'use client';

import Link from 'next/link';
import { use } from 'react';
import { TeachView } from '../../../../../features/teaching/teach-view';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href={`/teacher/sessions/${id}`} className="text-primary underline">
          Buổi dạy
        </Link>{' '}
        / Trình chiếu
      </nav>
      <TeachView sessionId={id} />
    </>
  );
}
