'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { CompetitionsPanel } from '../../../features/learning/learning-panels';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Cuộc thi</h1>
      <WithAnyPermission any={['classes:manage']}>
        {() => <CompetitionsPanel judge />}
      </WithAnyPermission>
    </>
  );
}
