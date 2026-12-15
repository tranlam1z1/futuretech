'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { TasksPanel } from '../../../features/crm/tasks-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Việc của tôi</h1>
      <WithAnyPermission any={['leads:read']}>{() => <TasksPanel />}</WithAnyPermission>
    </>
  );
}
