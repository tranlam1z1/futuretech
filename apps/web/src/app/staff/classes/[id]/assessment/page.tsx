'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithAnyPermission } from '../../../../../features/academic/with-permissions';
import { ClassAssessment } from '../../../../../features/assessment/class-assessment';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href={`/staff/classes/${id}`} className="text-primary underline">
          Chi tiết lớp
        </Link>{' '}
        / Bài tập và điểm
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Bài tập, điểm và chứng chỉ</h1>
      <WithAnyPermission any={['assessment:work']}>
        {(has) => <ClassAssessment classId={id} canIssue={has('classes:manage')} />}
      </WithAnyPermission>
    </>
  );
}
