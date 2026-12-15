'use client';

import { courseDetailSchema, type SessionItem } from '@futuretech/contracts';
import { Button, Dialog, ErrorState, Field, FormError, LoadingState, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

/** Pick one published lesson of the class's course for a session, or take the lesson off. */
export function AttachDialog({
  courseId,
  session,
  onClose,
  onSaved,
}: {
  courseId: string;
  session: SessionItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [lessonId, setLessonId] = useState('');
  const course = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => apiGet(`/courses/${courseId}`, courseDetailSchema),
  });
  const save = useMutation({
    mutationFn: () =>
      apiSend('PUT', `/sessions/${session.id}/lesson`, { lessonId: lessonId || null }, anything),
    onSuccess: onSaved,
  });
  return (
    <Dialog title={`Gắn bài cho buổi ${session.number}`} onClose={onClose}>
      {course.isPending && <LoadingState />}
      {course.isError && (
        <ErrorState description={course.error.message} onRetry={() => void course.refetch()} />
      )}
      {course.data && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <FormError message={save.error?.message} />
          <Field label="Bài giảng" hint="Chỉ hiện bài đã có bản công bố">
            <Select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              <option value="">Không gắn bài</option>
              {course.data.chapters.flatMap((chapter) =>
                chapter.lessons
                  .filter((lesson) => lesson.published)
                  .map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.title}
                    </option>
                  )),
              )}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={save.isPending}>
              Gắn bài
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
