'use client';

import { type SessionDetail, sessionDetailSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, FormError, Input, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { timeOf } from '../../lib/time';
import { SessionLifecycle } from './session-lifecycle';
import { ATTENDANCE } from './status';

const CHOICES = ['PRESENT', 'LATE', 'ABSENT_EXCUSED', 'ABSENT_UNEXCUSED'] as const;
type Choice = (typeof CHOICES)[number];
type Row = SessionDetail['roster'][number];

/** One screen for the whole class: tap a status per student, then save once. */
export function AttendanceSheet({ id }: { id: string }) {
  const client = useQueryClient();
  const [marks, setMarks] = useState<Record<string, { status: Choice; reason: string }>>({});
  const [problem, setProblem] = useState<string>();
  const session = useQuery({
    queryKey: ['session', id],
    queryFn: () => apiGet(`/sessions/${id}`, sessionDetailSchema),
    // A refetch must not replace what is being marked.
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (records: object[]) =>
      apiSend('PUT', `/sessions/${id}/attendance`, { records }, sessionDetailSchema),
    onSuccess: (saved) => {
      setMarks({});
      client.setQueryData(['session', id], saved);
    },
  });

  if (session.isPending) return <LoadingState />;
  if (session.isError) {
    return (
      <ErrorState description={session.error.message} onRetry={() => void session.refetch()} />
    );
  }
  const data = session.data;
  const recorded = (row: Row) => row.status !== null && row.status !== 'EXPECTED';
  const choose = (row: Row, status: Choice) =>
    setMarks((current) => ({
      ...current,
      [row.studentId]: { status, reason: current[row.studentId]?.reason ?? '' },
    }));

  const submit = () => {
    setProblem(undefined);
    const records = [];
    for (const row of data.roster) {
      const mark = marks[row.studentId];
      if (!mark || mark.status === row.status) continue;
      if (recorded(row) && !mark.reason.trim()) {
        setProblem(`Nhập lý do sửa cho ${row.name}`);
        return;
      }
      records.push({
        studentId: row.studentId,
        status: mark.status,
        ...(recorded(row) ? { reason: mark.reason.trim() } : {}),
      });
    }
    if (records.length > 0) save.mutate(records);
  };

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{data.className}</h2>
        <p className="text-sm text-muted-foreground">
          Buổi {data.number} · {timeOf(data.startsAt)}–{timeOf(data.endsAt)} · {data.roomName}
        </p>
      </div>
      <SessionLifecycle session={data} />
      {data.status !== 'CANCELLED' && !data.canRecord && (
        <p role="status">Bạn không điểm danh được buổi này.</p>
      )}
      <FormError message={problem ?? save.error?.message} />
      <ul className="divide-y divide-border">
        {data.roster.map((row) => {
          const mark = marks[row.studentId];
          const current = mark?.status ?? row.status;
          return (
            <li key={row.studentId} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{row.name}</span>
                <span className="text-sm text-muted-foreground">{row.code}</span>
                {row.kind === 'MAKEUP' && <span className="text-sm">Học bù</span>}
                {!data.canRecord && row.status && (
                  <span className="text-sm">{ATTENDANCE[row.status]}</span>
                )}
              </div>
              {data.canRecord && (
                <div
                  role="group"
                  aria-label={`Điểm danh ${row.name}`}
                  className="flex flex-wrap gap-2"
                >
                  {CHOICES.map((choice) => (
                    <Button
                      key={choice}
                      variant={current === choice ? 'primary' : 'outline'}
                      aria-pressed={current === choice}
                      onClick={() => choose(row, choice)}
                    >
                      {ATTENDANCE[choice]}
                    </Button>
                  ))}
                  {mark && recorded(row) && mark.status !== row.status && (
                    <Input
                      aria-label={`Lý do sửa ${row.name}`}
                      placeholder="Lý do sửa"
                      className="max-w-xs"
                      value={mark.reason}
                      onChange={(event) =>
                        setMarks({
                          ...marks,
                          [row.studentId]: { ...mark, reason: event.target.value },
                        })
                      }
                    />
                  )}
                </div>
              )}
              {row.history.length > 1 && (
                <details className="text-sm">
                  <summary className="min-h-11 cursor-pointer">Lịch sử sửa</summary>
                  <ul>
                    {row.history.map((change, index) => (
                      <li key={index}>
                        {change.byName}:{' '}
                        {change.from ? ATTENDANCE[change.from as keyof typeof ATTENDANCE] : 'mới'} →{' '}
                        {ATTENDANCE[change.to as keyof typeof ATTENDANCE]}
                        {change.reason && ` (${change.reason})`}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {data.canRecord && (
        <Button disabled={save.isPending || Object.keys(marks).length === 0} onClick={submit}>
          Lưu điểm danh
        </Button>
      )}
    </Card>
  );
}
