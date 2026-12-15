'use client';

import Link from 'next/link';
import { use } from 'react';
import { AttendanceSheet } from '../../../../features/academic/attendance-sheet';
import { LessonPanel } from '../../../../features/teaching/lesson-panel';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/teacher" className="text-primary underline">
          Tổng quan
        </Link>{' '}
        / Buổi dạy
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Buổi dạy</h1>
      <div className="space-y-4">
        <LessonPanel sessionId={id} />
        <AttendanceSheet id={id} />
      </div>
    </>
  );
}
