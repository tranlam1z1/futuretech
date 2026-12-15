'use client';

import Link from 'next/link';
import { use } from 'react';
import { ClassView } from '../../../../features/academic/class-view';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/classes" className="text-primary underline">
          Lớp học
        </Link>{' '}
        / Chi tiết
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Chi tiết lớp</h1>
      <WithAnyPermission any={['classes:read', 'schedule:own']}>
        {() => <ClassView id={id} />}
      </WithAnyPermission>
    </>
  );
}
