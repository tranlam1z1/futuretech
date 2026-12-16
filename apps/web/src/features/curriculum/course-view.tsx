'use client';

import {
  courseDetailSchema,
  courseSchema,
  programTreeSchema,
  teachersSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  FormError,
  LoadingState,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { courseBody, courseFields } from './course-fields';
import { type FieldSpec, FormDialog, tagsFrom } from './form-dialog';
import { STATUS_LABELS } from './status';

interface Open {
  title: string;
  fields: FieldSpec[];
  save: (values: Record<string, string>, form: FormData) => Promise<unknown>;
}

/** Endpoints that answer 201 or 204 with a body the screen does not use. */
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function CourseView({
  id,
  canManage,
  canAuthor,
}: {
  id: string;
  canManage: boolean;
  canAuthor: boolean;
}) {
  const client = useQueryClient();
  const [form, setForm] = useState<Open>();
  const [assigning, setAssigning] = useState(false);
  const course = useQuery({
    queryKey: ['course', id],
    queryFn: () => apiGet(`/courses/${id}`, courseDetailSchema),
  });
  const programs = useQuery({
    queryKey: ['programs'],
    queryFn: () => apiGet('/programs', programTreeSchema),
    enabled: canManage,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['course', id] });
  if (course.isPending) return <LoadingState />;
  if (course.isError) {
    return <ErrorState description={course.error.message} onRetry={() => void course.refetch()} />;
  }
  const data = course.data;
  const send = (method: 'POST' | 'PATCH', path: string, body: unknown) =>
    method === 'PATCH'
      ? fetchPatch(path, body).then(refresh)
      : apiSend(method, path, body, anything).then(refresh);

  const editCourse = () =>
    setForm({
      title: 'Sửa khóa học',
      fields: [
        ...courseFields(data, programs.data?.items.flatMap((p) => p.courses) ?? []),
        { name: 'active', label: 'Đang sử dụng', type: 'checkbox', value: data.active },
      ],
      save: (values, raw) =>
        apiSend(
          'PATCH',
          `/courses/${id}`,
          { ...courseBody(values), active: raw.has('active'), version: data.version },
          courseSchema,
        ).then(refresh),
    });

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{data.name}</h2>
          {canManage && (
            <Button variant="outline" onClick={editCourse}>
              Sửa khóa
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {data.programName} · {data.code} · cấp {data.level} · {data.ageMin}–{data.ageMax} tuổi
        </p>
        <Link
          href={`/staff/curriculum/courses/${id}/questions`}
          className="mt-2 inline-flex min-h-11 items-center text-sm text-primary underline"
        >
          Ngân hàng câu hỏi
        </Link>
        {canManage && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span>Giáo viên: {data.teachers.map((t) => t.name).join(', ') || 'chưa gán'}</span>
            <Button variant="outline" onClick={() => setAssigning(true)}>
              Gán giáo viên
            </Button>
          </div>
        )}
      </Card>

      {data.chapters.length === 0 && (
        <Card>
          <EmptyState title="Chưa có chương nào" />
        </Card>
      )}
      {data.chapters.map((chapter) => (
        <Card key={chapter.id}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{chapter.title}</h3>
            <div className="flex flex-wrap gap-2">
              {canAuthor && (
                <Button
                  variant="outline"
                  aria-label={`Thêm bài vào ${chapter.title}`}
                  onClick={() =>
                    setForm({
                      title: `Thêm bài vào ${chapter.title}`,
                      fields: [
                        { name: 'title', label: 'Tên bài' },
                        {
                          name: 'tags',
                          label: 'Thẻ',
                          required: false,
                          hint: 'Cách nhau bằng dấu phẩy',
                        },
                      ],
                      save: (v) =>
                        send('POST', `/chapters/${chapter.id}/lessons`, {
                          title: v.title,
                          tags: tagsFrom(v.tags ?? ''),
                        }),
                    })
                  }
                >
                  Thêm bài
                </Button>
              )}
              {canManage && (
                <Button
                  variant="outline"
                  aria-label={`Sửa chương ${chapter.title}`}
                  onClick={() =>
                    setForm({
                      title: 'Sửa chương',
                      fields: [
                        { name: 'title', label: 'Tên chương', value: chapter.title },
                        {
                          name: 'position',
                          label: 'Thứ tự',
                          type: 'number',
                          value: chapter.position,
                        },
                      ],
                      save: (v) =>
                        send('PATCH', `/chapters/${chapter.id}`, {
                          title: v.title,
                          position: Number(v.position),
                        }),
                    })
                  }
                >
                  Sửa
                </Button>
              )}
            </div>
          </div>
          <ul>
            {chapter.lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center gap-x-3">
                <Link
                  href={`/staff/curriculum/lessons/${lesson.id}`}
                  className="inline-flex min-h-11 items-center text-primary underline"
                >
                  {lesson.title}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {lesson.published ? 'Đã công bố' : 'Chưa công bố'}
                  {lesson.openStatus && ` · ${STATUS_LABELS[lesson.openStatus]}`}
                </span>
                {canManage && (
                  <Button
                    variant="outline"
                    aria-label={`Sửa bài ${lesson.title}`}
                    onClick={() =>
                      setForm({
                        title: 'Sửa bài',
                        fields: [
                          { name: 'title', label: 'Tên bài', value: lesson.title },
                          {
                            name: 'position',
                            label: 'Thứ tự',
                            type: 'number',
                            value: lesson.position,
                          },
                          {
                            name: 'tags',
                            label: 'Thẻ',
                            required: false,
                            value: lesson.tags.join(', '),
                          },
                        ],
                        save: (v) =>
                          send('PATCH', `/lessons/${lesson.id}`, {
                            title: v.title,
                            position: Number(v.position),
                            tags: tagsFrom(v.tags ?? ''),
                          }),
                      })
                    }
                  >
                    Sửa
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
      {canManage && (
        <Button
          onClick={() =>
            setForm({
              title: 'Thêm chương',
              fields: [{ name: 'title', label: 'Tên chương' }],
              save: (v) => send('POST', `/courses/${id}/chapters`, { title: v.title }),
            })
          }
        >
          Thêm chương
        </Button>
      )}
      {form && <FormDialog {...form} onClose={() => setForm(undefined)} />}
      {assigning && (
        <TeachersDialog
          courseId={id}
          assigned={data.teachers.map((t) => t.id)}
          onClose={() => setAssigning(false)}
          onSaved={() => {
            setAssigning(false);
            void refresh();
          }}
        />
      )}
    </div>
  );
}

/** `PATCH` on chapters and lessons answers 204. */
async function fetchPatch(path: string, body: unknown): Promise<void> {
  await apiSend('PATCH', path, body, anything);
}

function TeachersDialog({
  courseId,
  assigned,
  onClose,
  onSaved,
}: {
  courseId: string;
  assigned: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const teachers = useQuery({
    queryKey: ['curriculum-teachers'],
    queryFn: () => apiGet('/curriculum/teachers', teachersSchema),
  });
  const save = useMutation({
    mutationFn: (userIds: string[]) =>
      apiSend('PUT', `/courses/${courseId}/teachers`, { userIds }, anything),
    onSuccess: onSaved,
  });
  return (
    <Dialog title="Gán giáo viên" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget).getAll('userId').map(String));
        }}
      >
        <FormError message={save.error?.message ?? teachers.error?.message} />
        {teachers.isPending && <LoadingState />}
        {teachers.data?.items.length === 0 && (
          <p className="text-sm">Chưa có tài khoản giáo viên. Tạo ở Cài đặt.</p>
        )}
        <div className="max-h-64 overflow-y-auto">
          {teachers.data?.items.map((teacher) => (
            <label key={teacher.id} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="userId"
                value={teacher.id}
                defaultChecked={assigned.includes(teacher.id)}
              />
              {teacher.name}
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending || !teachers.data}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
