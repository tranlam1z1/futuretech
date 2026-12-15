'use client';

import { StudentsPanel } from '../../../features/students/students-panel';
import { WithStudentAccess } from '../../../features/students/students-page';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Học viên</h1>
      <WithStudentAccess>
        {(canManage) => <StudentsPanel canManage={canManage} />}
      </WithStudentAccess>
    </>
  );
}
