'use client';

import { WeekSchedule } from '../../../features/academic/week-schedule';
import { WithAnyPermission } from '../../../features/academic/with-permissions';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lịch học</h1>
      <WithAnyPermission any={['classes:read']}>
        {() => <WeekSchedule withRoomFilter href={(s) => `/staff/classes/${s.classId}`} />}
      </WithAnyPermission>
    </>
  );
}
