'use client';

import Link from 'next/link';
import { use } from 'react';
import { AttendanceSheet } from '../../../../features/academic/attendance-sheet';
import { LessonPanel } from '../../../../features/teaching/lesson-panel';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/calendar" className="text-primary underline">
          Lịch học
        </Link>{' '}
        / Điểm danh
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Điểm danh</h1>
      <WithAnyPermission any={['classes:read', 'schedule:own']}>
        {() => (
          <div className="space-y-4">
            <LessonPanel sessionId={id} />
            <AttendanceSheet id={id} />
          </div>
        )}
      </WithAnyPermission>
    </>
  );
}
