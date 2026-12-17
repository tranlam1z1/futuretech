import { Button, Field, Input, Select } from '@futuretech/ui';
import type { Metadata } from 'next';
import { CourseCard } from '../../../components/course-card';
import { listPages, siteUrl } from '../../../lib/public-api';
import { getT } from '../../../lib/locale';

type Props = { searchParams: Promise<{ age?: string; level?: string; program?: string }> };

/** `?program=` is the own page of one training area, with its own title and address. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const t = await getT();
  const { program } = await searchParams;
  const query = program ? `?${new URLSearchParams({ program })}` : '';
  return {
    title: program ?? t('Khóa học', 'Courses'),
    alternates: { canonical: `${siteUrl()}/programs${query}` },
  };
}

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
  const t = await getT();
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
      <h1 className="mb-4 text-2xl font-semibold">{program || t('Khóa học', 'Courses')}</h1>
      {programs.length > 1 && (
        <nav aria-label={t('Mảng đào tạo', 'Training area')} className="mb-4 flex flex-wrap gap-3">
          {programs.map((name) => (
            <a
              key={name}
              href={`/programs?${new URLSearchParams({ program: name })}`}
              className="flex min-h-11 items-center underline"
            >
              {name}
            </a>
          ))}
        </nav>
      )}
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Field label={t('Mảng đào tạo', 'Training area')}>
            <Select name="program" defaultValue={program ?? ''}>
              <option value="">{t('Tất cả', 'All')}</option>
              {programs.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-32">
          <Field label={t('Độ tuổi', 'Age')}>
            <Input name="age" type="number" min={5} max={18} defaultValue={age} />
          </Field>
        </div>
        <div className="w-40">
          <Field label={t('Cấp độ', 'Level')}>
            <Select name="level" defaultValue={level ?? ''}>
              <option value="">{t('Tất cả', 'All')}</option>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {t('Cấp', 'Level')} {l}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button type="submit">{t('Lọc khóa học', 'Filter courses')}</Button>
      </form>
      {shown.length === 0 ? (
        <p className="text-muted-foreground">
          {age || level || program
            ? t('Không có khóa học phù hợp bộ lọc.', 'No course matches the filter.')
            : t('Danh sách khóa học đang được cập nhật.', 'The course list is being updated.')}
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
