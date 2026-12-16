'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithAnyPermission } from '../../../../../../features/academic/with-permissions';
import { ReportForm } from '../../../../../../features/assessment/staff-messages';

export default function Page({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const { id, sessionId } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href={`/staff/classes/${id}`} className="text-primary underline">
          Chi tiết lớp
        </Link>{' '}
        / Báo cáo buổi học
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Báo cáo sau buổi học</h1>
      <WithAnyPermission any={['assessment:work']}>
        {() => <ReportForm sessionId={sessionId} classId={id} />}
      </WithAnyPermission>
    </>
  );
}
