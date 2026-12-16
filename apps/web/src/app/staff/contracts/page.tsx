'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ContractsPanel } from '../../../features/billing/contracts-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Hợp đồng học phí</h1>
      <WithAnyPermission any={['finance:read']}>
        {(has) => <ContractsPanel canManage={has('finance:manage')} />}
      </WithAnyPermission>
    </>
  );
}
