'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ReceivablesPanel } from '../../../features/billing/receivables-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Công nợ và phiếu thu</h1>
      <WithAnyPermission any={['finance:read']}>
        {(has) => (
          <ReceivablesPanel canManage={has('finance:manage')} canRefund={has('finance:refund')} />
        )}
      </WithAnyPermission>
    </>
  );
}
