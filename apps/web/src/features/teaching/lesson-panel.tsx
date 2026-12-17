'use client';

import { downloadSchema, sessionLessonSchema } from '@futuretech/contracts';
import { Card, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { apiGet } from '../../lib/api-client';
import { saveLessonCopy } from './offline-copy';

/** The lesson of one session: which version, and the way into teaching mode when it is time. */
export function LessonPanel({ sessionId }: { sessionId: string }) {
  const lesson = useQuery({
    queryKey: ['session-lesson', sessionId],
    queryFn: () => apiGet(`/sessions/${sessionId}/lesson`, sessionLessonSchema),
  });
  const save = useMutation({
    mutationFn: async () => {
      const { lessonTitle, version } = lesson.data as Extract<
        NonNullable<typeof lesson.data>,
        { assigned: true }
      >;
      await saveLessonCopy(lessonTitle, version!.content, version!.items, async (id) => {
        const link = await apiGet(`/sessions/${sessionId}/lesson/files/${id}`, downloadSchema);
        return link.url;
      });
    },
  });
  if (lesson.isPending) return <LoadingState />;
  if (lesson.isError) {
    return <ErrorState description={lesson.error.message} onRetry={() => void lesson.refetch()} />;
  }
  const data = lesson.data;
  if (!data.assigned) return <EmptyState title="Chưa gắn bài giảng cho buổi này" />;
  const { version } = data;
  return (
    <Card>
      <h2 className="text-lg font-semibold">{data.lessonTitle}</h2>
      {version ? (
        <p className="text-sm text-muted-foreground">
          Bản {version.number}, {data.pinned ? 'đã dùng để dạy buổi này' : 'công bố hiện tại'}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Bài chưa có bản công bố</p>
      )}
      {data.progress && data.progress.totalSlides > 0 && (
        <p className="text-sm">
          Đã dạy {data.progress.doneSlides.length}/{data.progress.totalSlides} slide
        </p>
      )}
      {version && (
        <button
          type="button"
          className="mt-2 mr-3 inline-flex min-h-11 items-center text-sm text-primary underline"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? 'Đang tải…' : 'Tải bản dùng khi mất mạng'}
        </button>
      )}
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      {version && data.canTeach && (
        <Link
          href={`/teacher/sessions/${sessionId}/teach`}
          className="mt-2 inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Vào chế độ trình chiếu
        </Link>
      )}
    </Card>
  );
}
