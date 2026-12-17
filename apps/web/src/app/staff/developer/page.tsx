'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { DeveloperPanel } from '../../../features/learning/learning-panels';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">API và webhook</h1>
      <WithAnyPermission any={['integrations:manage']}>
        {() => <DeveloperPanel />}
      </WithAnyPermission>
    </>
  );
}
