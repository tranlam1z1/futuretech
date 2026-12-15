'use client';

import { taskListSchema, taskSchema } from '@futuretech/contracts';
import { Button, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { dayKey, timeOf } from '../../lib/time';

/** The work given to me, late first. */
export function TasksPanel() {
  const client = useQueryClient();
  const [done, setDone] = useState<'0' | '1'>('0');
  const [now] = useState(() => Date.now());
  const tasks = useQuery({
    queryKey: ['tasks', done],
    queryFn: () => apiGet(`/tasks?done=${done}`, taskListSchema),
  });
  const toggle = useMutation({
    mutationFn: (t: { id: string; done: boolean; version: number }) =>
      apiSend('PUT', `/tasks/${t.id}/done`, { done: t.done, version: t.version }, taskSchema),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['tasks'] }),
  });
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Lọc việc" className="flex gap-2">
        <Button
          variant={done === '0' ? 'primary' : 'outline'}
          aria-pressed={done === '0'}
          onClick={() => setDone('0')}
        >
          Cần làm
        </Button>
        <Button
          variant={done === '1' ? 'primary' : 'outline'}
          aria-pressed={done === '1'}
          onClick={() => setDone('1')}
        >
          Đã xong
        </Button>
      </div>
      {tasks.isPending && <LoadingState />}
      {tasks.isError && (
        <ErrorState description={tasks.error.message} onRetry={() => void tasks.refetch()} />
      )}
      {toggle.isError && (
        <p role="alert" className="text-sm text-destructive">
          {toggle.error.message}
        </p>
      )}
      {tasks.data?.items.length === 0 && (
        <EmptyState title={done === '0' ? 'Không có việc cần làm' : 'Chưa có việc nào xong'} />
      )}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
        {tasks.data?.items.map((t) => {
          const late = !t.doneAt && new Date(t.dueAt).getTime() < now;
          return (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
              <Button
                variant="outline"
                aria-label={`${t.doneAt ? 'Mở lại' : 'Xong'}: ${t.title}`}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate({ id: t.id, done: !t.doneAt, version: t.version })}
              >
                {t.doneAt ? 'Mở lại' : 'Xong'}
              </Button>
              <span className="font-medium">{t.title}</span>
              <span className="text-muted-foreground">
                Hạn {dayKey(t.dueAt).split('-').reverse().join('/')} {timeOf(t.dueAt)}
              </span>
              {late && <span className="font-medium text-destructive">Quá hạn</span>}
              {t.leadId && (
                <Link href={`/staff/leads/${t.leadId}`} className="text-primary underline">
                  {t.leadCode} · {t.parentName}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
