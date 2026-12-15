'use client';

import { WeekSchedule } from '../../../features/academic/week-schedule';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lịch dạy</h1>
      <WeekSchedule href={(s) => `/teacher/sessions/${s.id}`} />
    </>
  );
}
