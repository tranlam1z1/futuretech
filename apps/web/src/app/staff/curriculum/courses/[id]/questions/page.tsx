'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithCurriculum } from '../../../../../../features/curriculum/access';
import { QuestionBank } from '../../../../../../features/assessment/question-bank';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href={`/staff/curriculum/courses/${id}`} className="text-primary underline">
          Khóa học
        </Link>{' '}
        / Câu hỏi
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Câu hỏi của khóa học</h1>
      <WithCurriculum>
        {(rights) => <QuestionBank courseId={id} canAuthor={rights.canAuthor} />}
      </WithCurriculum>
    </>
  );
}
