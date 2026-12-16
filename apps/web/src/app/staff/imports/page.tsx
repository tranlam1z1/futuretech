'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ImportsPanel } from '../../../features/integrations/imports-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Nhập và xuất dữ liệu</h1>
      <WithAnyPermission any={['integrations:manage']}>{() => <ImportsPanel />}</WithAnyPermission>
    </>
  );
}
