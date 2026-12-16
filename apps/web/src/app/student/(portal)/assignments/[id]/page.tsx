'use client';

import Link from 'next/link';
import { use } from 'react';
import { StudentAssignment } from '../../../../../features/assessment/student-work';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/student/assignments" className="text-primary underline">
          Bài tập
        </Link>
      </nav>
      <StudentAssignment id={id} />
    </>
  );
}
