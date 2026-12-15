'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { TrialsPanel } from '../../../features/crm/trials-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lịch học thử</h1>
      <WithAnyPermission any={['leads:read']}>
        {(has) => <TrialsPanel canWork={has('leads:work')} />}
      </WithAnyPermission>
    </>
  );
}
