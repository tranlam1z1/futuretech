'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { ClassProgress } from '../../../../features/integrations/progress-report';

export default function Page({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = use(params);
  return (
    <>
      <Link href="/staff/reports" className="text-sm text-primary underline">
        ← Báo cáo tiến độ
      </Link>
      <h1 className="my-4 text-2xl font-semibold">Tiến độ của lớp</h1>
      <WithAnyPermission any={['classes:read', 'schedule:own']}>
        {() => <ClassProgress classId={classId} />}
      </WithAnyPermission>
    </>
  );
}
