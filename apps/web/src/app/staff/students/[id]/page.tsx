'use client';

import Link from 'next/link';
import { use } from 'react';
import { TransferHistory } from '../../../../features/students/transfer-history';
import { StudentDetailView } from '../../../../features/students/student-detail';
import { WithStudentAccess } from '../../../../features/students/students-page';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/students" className="text-primary underline">
          Học viên
        </Link>{' '}
        / Hồ sơ
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Hồ sơ học viên</h1>
      <WithStudentAccess>
        {(canManage) => (
          <>
            <StudentDetailView id={id} canManage={canManage} />
            <TransferHistory studentId={id} />
          </>
        )}
      </WithStudentAccess>
    </>
  );
}
