'use client';

import Link from 'next/link';
import { use } from 'react';
import { AttendanceSheet } from '../../../../features/academic/attendance-sheet';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/teacher" className="text-primary underline">
          Lịch dạy
        </Link>{' '}
        / Điểm danh
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Điểm danh</h1>
      <AttendanceSheet id={id} />
    </>
  );
}
