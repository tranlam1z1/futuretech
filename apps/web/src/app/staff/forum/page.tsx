'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { ForumPanel } from '../../../features/operations/forum-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Hỏi đáp theo lớp</h1>
      <WithAnyPermission any={['assessment:work']}>{() => <ForumPanel />}</WithAnyPermission>
    </>
  );
}
