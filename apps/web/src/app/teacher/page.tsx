'use client';

import { TeacherDashboard } from '../../features/teaching/teacher-dashboard';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Tổng quan giảng dạy</h1>
      <TeacherDashboard />
    </>
  );
}
