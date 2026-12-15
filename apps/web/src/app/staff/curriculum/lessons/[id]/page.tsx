'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithCurriculum } from '../../../../../features/curriculum/access';
import { LessonView } from '../../../../../features/curriculum/lesson-view';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/curriculum" className="text-primary underline">
          Chương trình
        </Link>{' '}
        / Bài học
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Bài học</h1>
      <WithCurriculum>
        {(rights) => <LessonView id={id} canAuthor={rights.canAuthor} />}
      </WithCurriculum>
    </>
  );
}
