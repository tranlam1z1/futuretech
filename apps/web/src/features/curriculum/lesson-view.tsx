'use client';

import { lessonDetailSchema, versionSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, FormError, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { STATUS_LABELS } from './status';
import { VersionPanel } from './version-panel';

export function LessonView({ id, canAuthor }: { id: string; canAuthor: boolean }) {
  const client = useQueryClient();
  const [selected, setSelected] = useState<string>();
  const lesson = useQuery({
    queryKey: ['lesson', id],
    queryFn: () => apiGet(`/lessons/${id}`, lessonDetailSchema),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['lesson', id] });
  const draft = useMutation({
    mutationFn: () => apiSend('POST', `/lessons/${id}/versions`, {}, versionSchema),
    onSuccess: (created) => {
      setSelected(created.id);
      void refresh();
    },
  });
  if (lesson.isPending) return <LoadingState />;
  if (lesson.isError) {
    return <ErrorState description={lesson.error.message} onRetry={() => void lesson.refetch()} />;
  }
  const { versions } = lesson.data;
  const current = versions.find((v) => v.id === selected) ?? versions[0];
  const open = versions.some((v) => v.status === 'DRAFT' || v.status === 'IN_REVIEW');

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">{lesson.data.title}</h2>
        <Link
          href={`/staff/curriculum/courses/${lesson.data.courseId}`}
          className="inline-flex min-h-11 items-center text-sm text-primary underline"
        >
          {lesson.data.courseName}
        </Link>
        <FormError message={draft.error?.message} />
        <div role="group" aria-label="Phiên bản" className="flex flex-wrap gap-2">
          {versions.map((v) => (
            <Button
              key={v.id}
              variant={v === current ? 'primary' : 'outline'}
              aria-pressed={v === current}
              onClick={() => setSelected(v.id)}
            >
              Bản {v.number} · {STATUS_LABELS[v.status]}
            </Button>
          ))}
          {canAuthor && !open && (
            <Button variant="outline" disabled={draft.isPending} onClick={() => draft.mutate()}>
              Soạn bản mới
            </Button>
          )}
        </div>
        {!current && <p className="mt-2 text-sm">Bài chưa có nội dung công bố.</p>}
      </Card>
      {current && (
        <VersionPanel
          key={current.id}
          versionId={current.id}
          courseId={lesson.data.courseId}
          onChanged={() => void refresh()}
        />
      )}
    </div>
  );
}
