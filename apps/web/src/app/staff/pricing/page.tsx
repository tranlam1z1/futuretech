'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { PricingPanel } from '../../../features/billing/pricing-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Bảng giá và ưu đãi</h1>
      <WithAnyPermission any={['finance:read']}>
        {(has, roles) => (
          <PricingPanel
            canManage={has('finance:manage')}
            // Organisation-wide prices and discounts need a money role that is not tied to a branch.
            canAll={roles.some(
              (r) => r.branchId === null && ['ADMIN', 'ACCOUNTANT'].includes(r.role),
            )}
          />
        )}
      </WithAnyPermission>
    </>
  );
}
