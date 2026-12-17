import { Button, Field, Input, Select } from '@futuretech/ui';
import type { Metadata } from 'next';
import { CourseCard } from '../../../components/course-card';
import { listPages } from '../../../lib/public-api';

export const metadata: Metadata = { title: 'Khóa học' };

type Props = { searchParams: Promise<{ age?: string; level?: string; program?: string }> };

/**
 * Every published course, so the filters cover the whole catalogue.
 * shortcut: reads up to 10 pages of 50; move filtering to the API past 500 courses.
 */
async function allCourses() {
  const first = await listPages('COURSE', 1, 50);
  if (!first) return first;
  const pages = Math.min(10, Math.ceil(first.total / 50));
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => listPages('COURSE', i + 2, 50)),
  );
  return { ...first, items: [...first.items, ...rest.flatMap((r) => r?.items ?? [])] };
}

export default async function Page({ searchParams }: Props) {
  const { age, level, program } = await searchParams;
  const courses = await allCourses();
  const levels = [...new Set(courses?.items.flatMap((c) => c.course?.level ?? []))].sort(
    (a, b) => a - b,
  );
  const programs = [...new Set(courses?.items.flatMap((c) => c.course?.programName ?? []))].sort();
  const shown = (courses?.items ?? []).filter(
    (c) =>
      (!age || (c.course && c.course.ageMin <= Number(age) && Number(age) <= c.course.ageMax)) &&
      (!level || c.course?.level === Number(level)) &&
      (!program || c.course?.programName === program),
  );
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Khóa học</h1>
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Field label="Mảng đào tạo">
            <Select name="program" defaultValue={program ?? ''}>
              <option value="">Tất cả</option>
              {programs.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-32">
          <Field label="Độ tuổi">
            <Input name="age" type="number" min={5} max={18} defaultValue={age} />
          </Field>
        </div>
        <div className="w-40">
          <Field label="Cấp độ">
            <Select name="level" defaultValue={level ?? ''}>
              <option value="">Tất cả</option>
              {levels.map((l) => (
                <option key={l} value={l}>
                  Cấp {l}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button type="submit">Lọc khóa học</Button>
      </form>
      {shown.length === 0 ? (
        <p className="text-muted-foreground">
          {age || level || program
            ? 'Không có khóa học phù hợp bộ lọc.'
            : 'Danh sách khóa học đang được cập nhật.'}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((c) => (
            <CourseCard key={c.slug} page={c} />
          ))}
        </div>
      )}
    </>
  );
}
