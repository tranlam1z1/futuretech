'use client';

import Link from 'next/link';
import { use } from 'react';
import { TeacherClass } from '../../../../features/teaching/teacher-class';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/teacher/classes" className="text-primary underline">
          Lớp của tôi
        </Link>{' '}
        / Chi tiết
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Chi tiết lớp</h1>
      <TeacherClass id={id} />
    </>
  );
}
