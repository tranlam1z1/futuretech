'use client';

import { TeacherClasses } from '../../../features/teaching/teacher-classes';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Lớp của tôi</h1>
      <TeacherClasses />
    </>
  );
}
