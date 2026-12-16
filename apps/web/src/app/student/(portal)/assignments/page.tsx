import { StudentAssignments } from '../../../../features/assessment/student-work';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Bài tập của em</h1>
      <StudentAssignments />
    </>
  );
}
