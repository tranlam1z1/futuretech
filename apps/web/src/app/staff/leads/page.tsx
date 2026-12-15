'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { LeadBoard } from '../../../features/crm/lead-board';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Tuyển sinh</h1>
      <WithAnyPermission any={['leads:read']}>
        {(has) => <LeadBoard canWork={has('leads:work')} />}
      </WithAnyPermission>
    </>
  );
}
