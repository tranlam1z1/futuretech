'use client';

import { sessionLessonSchema } from '@futuretech/contracts';
import { EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { Slideshow } from './slideshow';

export function TeachView({ sessionId }: { sessionId: string }) {
  const lesson = useQuery({
    queryKey: ['session-lesson', sessionId],
    queryFn: () => apiGet(`/sessions/${sessionId}/lesson`, sessionLessonSchema),
  });
  if (lesson.isPending) return <LoadingState />;
  if (lesson.isError) {
    return <ErrorState description={lesson.error.message} onRetry={() => void lesson.refetch()} />;
  }
  if (!lesson.data.assigned || !lesson.data.version) {
    return <EmptyState title="Buổi này chưa có bài giảng để trình chiếu" />;
  }
  return <Slideshow sessionId={sessionId} lesson={lesson.data} />;
}
