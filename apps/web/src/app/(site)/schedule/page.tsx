import type { Metadata } from 'next';
import Link from 'next/link';
import { Button, Card, Field, Input, Select } from '@futuretech/ui';
import { getSchedule, listPages, siteUrl } from '../../../lib/public-api';
import { getT } from '../../../lib/locale';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t('Lịch khai giảng', 'Class schedule'),
    alternates: { canonical: `${siteUrl()}/schedule` },
  };
}

type Props = { searchParams: Promise<{ branch?: string; course?: string; age?: string }> };

export default async function Page({ searchParams }: Props) {
  const t = await getT();
  const { branch, course, age } = await searchParams;
  const [schedule, pages] = await Promise.all([getSchedule(), listPages('COURSE', 1, 50)]);
  // Ages come from the published course pages, matched by course name.
  const ages = new Map(pages?.items.flatMap((p) => (p.course ? [[p.course.name, p.course]] : [])));
  const all = schedule?.items ?? [];
  const shown = all.filter((c) => {
    const range = ages.get(c.courseName);
    return (
      (!branch || c.branchName === branch) &&
      (!course || c.courseName === course) &&
      (!age || (range && range.ageMin <= Number(age) && Number(age) <= range.ageMax))
    );
  });
  const branches = [...new Set(all.map((c) => c.branchName))];
  const courses = [...new Set(all.map((c) => c.courseName))];
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">{t('Lịch khai giảng', 'Class schedule')}</h1>
      {all.length > 0 && (
        <form className="mb-4 flex flex-wrap items-end gap-3">
          <div className="w-52">
            <Field label={t('Cơ sở', 'Branch')}>
              <Select name="branch" defaultValue={branch ?? ''}>
                <option value="">{t('Tất cả', 'All')}</option>
                {branches.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="w-52">
            <Field label={t('Khóa học', 'Course')}>
              <Select name="course" defaultValue={course ?? ''}>
                <option value="">{t('Tất cả', 'All')}</option>
                {courses.map((name) => (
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
          <Button type="submit">{t('Lọc lịch', 'Filter')}</Button>
        </form>
      )}
      {shown.length === 0 ? (
        <p className="text-muted-foreground">
          {all.length > 0
            ? t('Không có lớp phù hợp bộ lọc.', 'No class matches the filter.')
            : t(
                'Chưa có lớp nào khai giảng trong 90 ngày tới. Hãy để lại thông tin để được báo khi có lớp mới.',
                'No class starts in the next 90 days. Leave your details and we will tell you about new classes.',
              )}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((c) => (
            <Card key={`${c.className}-${c.startDate}-${c.branchName}`}>
              <h2 className="font-semibold">{c.className}</h2>
              <p className="text-sm">{c.courseName}</p>
              <p className="text-sm text-muted-foreground">
                {c.branchName}
                {c.branchAddress ? ` · ${c.branchAddress}` : ''}
              </p>
              <p className="mt-1 text-sm">
                {t('Khai giảng', 'Starts')} {c.startDate.split('-').reverse().join('/')} ·{' '}
                {c.hasSeats
                  ? t('Còn chỗ', 'Seats available')
                  : t('Hết chỗ, nhận danh sách chờ', 'Full, waiting list open')}
              </p>
              <Link
                href={`/contact?program=${encodeURIComponent(c.courseName)}`}
                className="inline-flex min-h-11 items-center text-primary underline"
              >
                {t('Đăng ký học thử, giữ chỗ', 'Book a trial class, hold a seat')}
              </Link>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
