import type { Metadata } from 'next';
import { CourseCard } from '../../../components/course-card';
import { listPages } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Khóa học' };

export default async function Page() {
  const courses = await listPages('COURSE', 1, 50);
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Khóa học</h1>
      {!courses || courses.items.length === 0 ? (
        <p className="text-muted-foreground">Danh sách khóa học đang được cập nhật.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.items.map((c) => (
            <CourseCard key={c.slug} page={c} />
          ))}
        </div>
      )}
    </>
  );
}
