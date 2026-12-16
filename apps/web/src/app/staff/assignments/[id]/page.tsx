'use client';

import { use } from 'react';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { AssignmentView } from '../../../../features/assessment/assignment-view';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Bài tập</h1>
      <WithAnyPermission any={['assessment:work']}>
        {() => <AssignmentView id={id} />}
      </WithAnyPermission>
    </>
  );
}
