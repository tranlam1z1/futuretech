'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithCurriculum } from '../../../../../features/curriculum/access';
import { CopyCourse } from '../../../../../features/curriculum/copy-course';
import { CourseView } from '../../../../../features/curriculum/course-view';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/curriculum" className="text-primary underline">
          Chương trình
        </Link>{' '}
        / Khóa học
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Khóa học</h1>
      <WithCurriculum>
        {(rights) => (
          <>
            <CourseView id={id} {...rights} />
            {rights.canManage && <CopyCourse courseId={id} />}
          </>
        )}
      </WithCurriculum>
    </>
  );
}
