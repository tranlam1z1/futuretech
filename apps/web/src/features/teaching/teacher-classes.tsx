'use client';

import { dashboardSchema } from '@futuretech/contracts';
import { EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { apiGet } from '../../lib/api-client';

/** Only the classes this account teaches or assists, even for someone who may read a branch. */
export function TeacherClasses() {
  const data = useQuery({
    queryKey: ['teacher-dashboard'],
    queryFn: () => apiGet('/teacher/dashboard', dashboardSchema),
  });
  if (data.isPending) return <LoadingState />;
  if (data.isError) {
    return <ErrorState description={data.error.message} onRetry={() => void data.refetch()} />;
  }
  if (data.data.classes.length === 0) return <EmptyState title="Bạn chưa được phân công lớp nào" />;
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {data.data.classes.map((c) => (
        <li key={c.id}>
          <Link
            href={`/teacher/classes/${c.id}`}
            className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm hover:bg-muted"
          >
            <span className="font-medium">{c.name}</span>
            <span className="font-mono text-muted-foreground">{c.code}</span>
            <span className="text-muted-foreground">{c.courseName}</span>
            <span>
              {c.seatsTaken}/{c.capacity} học viên
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
