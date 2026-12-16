'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ProgressReport } from '../../../features/integrations/progress-report';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Báo cáo tiến độ học tập</h1>
      <WithAnyPermission any={['classes:read', 'schedule:own']}>
        {() => <ProgressReport />}
      </WithAnyPermission>
    </>
  );
}
