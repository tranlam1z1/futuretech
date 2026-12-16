'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ExecutiveDashboard } from '../../../features/reports/dashboard';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Điều hành</h1>
      <WithAnyPermission any={['reports:read']}>{() => <ExecutiveDashboard />}</WithAnyPermission>
    </>
  );
}
