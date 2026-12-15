'use client';

import { ClassesPanel } from '../../../features/academic/classes-panel';
import { WithAnyPermission } from '../../../features/academic/with-permissions';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lớp học</h1>
      <WithAnyPermission any={['classes:read']}>
        {(has) => <ClassesPanel canManage={has('classes:manage')} />}
      </WithAnyPermission>
    </>
  );
}
