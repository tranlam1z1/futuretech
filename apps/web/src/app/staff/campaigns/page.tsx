'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { CampaignsPanel } from '../../../features/operations/campaigns-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Chiến dịch</h1>
      <WithAnyPermission any={['campaigns:manage']}>{() => <CampaignsPanel />}</WithAnyPermission>
    </>
  );
}
