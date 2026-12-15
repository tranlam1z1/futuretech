'use client';

import {
  courseSchema,
  lessonSummaryPageSchema,
  programSchema,
  type ProgramTree,
  programTreeSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Pagination,
} from '@futuretech/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { courseBody, courseFields } from './course-fields';
import { FormDialog } from './form-dialog';

type Program = ProgramTree['items'][number];
const link = 'inline-flex min-h-11 items-center text-primary underline';

export function CatalogPanel({ canManage }: { canManage: boolean }) {
  const client = useQueryClient();
  const [adding, setAdding] = useState<'program' | Program>();
  const programs = useQuery({
    queryKey: ['programs'],
    queryFn: () => apiGet('/programs', programTreeSchema),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['programs'] });
  if (programs.isPending) return <LoadingState />;
  if (programs.isError) {
    return (
      <ErrorState description={programs.error.message} onRetry={() => void programs.refetch()} />
    );
  }
  const items = programs.data.items;
  const courses = items.flatMap((program) => program.courses);

  return (
    <div className="space-y-4">
      {canManage && <Button onClick={() => setAdding('program')}>Thêm chương trình</Button>}
      {items.length === 0 && (
        <Card>
          <EmptyState
            title="Chưa có chương trình nào"
            description={canManage ? undefined : 'Bạn chưa được gán khóa học nào.'}
          />
        </Card>
      )}
      {items.map((program) => (
        <Card key={program.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {program.name} <span className="text-sm text-muted-foreground">{program.area}</span>
            </h2>
            {canManage && (
              <Button
                variant="outline"
                aria-label={`Thêm khóa vào ${program.name}`}
                onClick={() => setAdding(program)}
              >
                Thêm khóa
              </Button>
            )}
          </div>
          <ul>
            {program.courses.map((course) => (
              <li key={course.id} className="flex flex-wrap items-center gap-x-3">
                <Link href={`/staff/curriculum/courses/${course.id}`} className={link}>
                  {course.name}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {course.code} · cấp {course.level} · {course.ageMin}–{course.ageMax} tuổi
                  {!course.active && ' · đã ngừng'}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
      <LessonSearch />
      {adding === 'program' && (
        <FormDialog
          title="Thêm chương trình"
          fields={[
            { name: 'code', label: 'Mã' },
            { name: 'name', label: 'Tên' },
            { name: 'area', label: 'Mảng', hint: 'Robotics, Scratch, Python, AI, Đồ họa…' },
          ]}
          save={(values) => apiSend('POST', '/programs', values, programSchema).then(refresh)}
          onClose={() => setAdding(undefined)}
        />
      )}
      {adding && adding !== 'program' && (
        <FormDialog
          title={`Thêm khóa vào ${adding.name}`}
          fields={[{ name: 'code', label: 'Mã' }, ...courseFields(undefined, courses)]}
          save={(values) =>
            apiSend(
              'POST',
              '/courses',
              { programId: adding.id, code: values.code, ...courseBody(values) },
              courseSchema,
            ).then(refresh)
          }
          onClose={() => setAdding(undefined)}
        />
      )}
    </div>
  );
}

/** The shared library: every lesson the account may read, by title or tag. */
function LessonSearch() {
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [page, setPage] = useState(1);
  const lessons = useQuery({
    queryKey: ['lessons', search, tag, page],
    queryFn: () =>
      apiGet(
        `/lessons?page=${page}&search=${encodeURIComponent(search)}${tag ? `&tag=${encodeURIComponent(tag)}` : ''}`,
        lessonSummaryPageSchema,
      ),
  });
  const filter = (set: (value: string) => void) => (event: { target: { value: string } }) => {
    set(event.target.value);
    setPage(1);
  };
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">Thư viện bài học</h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <Field label="Tìm bài">
          <Input type="search" value={search} onChange={filter(setSearch)} />
        </Field>
        <Field label="Thẻ">
          <Input type="search" value={tag} onChange={filter(setTag)} />
        </Field>
      </div>
      {lessons.data?.total === 0 && <p className="text-sm">Không có bài phù hợp.</p>}
      {lessons.data && lessons.data.total > 0 && (
        <>
          <ul>
            {lessons.data.items.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center gap-x-3">
                <Link href={`/staff/curriculum/lessons/${lesson.id}`} className={link}>
                  {lesson.title}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {lesson.courseName}
                  {lesson.tags.length > 0 && ` · ${lesson.tags.join(', ')}`}
                </span>
              </li>
            ))}
          </ul>
          <Pagination {...lessons.data} onPage={setPage} />
        </>
      )}
    </Card>
  );
}
