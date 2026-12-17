'use client';

import {
  type AbsenceList,
  absenceListSchema,
  scheduleSchema,
  sessionDetailSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  LoadingState,
  Select,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { dayKey, timeOf } from '../../lib/time';
import { ATTENDANCE } from './status';

type Absence = AbsenceList['items'][number];

const when = (iso: string) => `${dayKey(iso).split('-').reverse().join('/')} ${timeOf(iso)}`;

/** Sessions the class's students missed, their makeups, and booking a new one. */
export function MakeupCard({ classId }: { classId: string }) {
  const [booking, setBooking] = useState<Absence>();
  const list = useQuery({
    queryKey: ['absences', classId],
    queryFn: () => apiGet(`/classes/${classId}/absences`, absenceListSchema),
  });
  return (
    <Card>
      <h2 className="mb-2 text-lg font-semibold">Buổi vắng và học bù</h2>
      {list.isPending && <LoadingState />}
      {list.isError && (
        <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />
      )}
      {list.data?.items.length === 0 && <EmptyState title="Chưa có buổi vắng" />}
      <ul className="divide-y divide-border">
        {list.data?.items.map((a) => {
          // A cancelled or missed makeup does not count: the student may book again.
          const settled = a.makeups.some(
            (m) => !m.cancelled && ['EXPECTED', 'PRESENT', 'LATE'].includes(m.status),
          );
          return (
            <li key={`${a.sessionId}:${a.studentId}`} className="space-y-1 py-2 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">{a.studentName}</span>
                <span>
                  Buổi {a.sessionNumber} · {when(a.startsAt)} ·{' '}
                  {a.excused ? 'Có phép' : 'Không phép'}
                </span>
                {!settled && (
                  <Button
                    variant="outline"
                    aria-label={`Đăng ký học bù cho ${a.studentName}, buổi ${a.sessionNumber}`}
                    onClick={() => setBooking(a)}
                  >
                    Đăng ký học bù
                  </Button>
                )}
              </div>
              {a.makeups.map((m) => (
                <p key={m.sessionId} className="text-muted-foreground">
                  Học bù: {m.className}, {when(m.startsAt)} ·{' '}
                  {m.cancelled ? 'Buổi đã hủy' : ATTENDANCE[m.status]}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
      {booking && (
        <BookDialog classId={classId} absence={booking} onClose={() => setBooking(undefined)} />
      )}
    </Card>
  );
}

function BookDialog({
  classId,
  absence,
  onClose,
}: {
  classId: string;
  absence: Absence;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const options = useQuery({
    queryKey: ['makeup-options', absence.sessionId],
    queryFn: () => apiGet(`/sessions/${absence.sessionId}/makeup-options`, scheduleSchema),
  });
  const book = useMutation({
    mutationFn: (sessionId: string) =>
      apiSend(
        'POST',
        `/sessions/${sessionId}/makeup`,
        { studentId: absence.studentId, missedSessionId: absence.sessionId },
        sessionDetailSchema,
      ),
    onSuccess: (session) => {
      client.setQueryData(['session', session.id], session);
      void client.invalidateQueries({ queryKey: ['absences', classId] });
      onClose();
    },
  });
  return (
    <Dialog title={`Học bù cho ${absence.studentName}`} onClose={onClose}>
      {options.isPending && <LoadingState />}
      {options.isError && (
        <ErrorState description={options.error.message} onRetry={() => void options.refetch()} />
      )}
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          book.mutate(String(new FormData(event.currentTarget).get('sessionId')));
        }}
      >
        <FormError message={book.error?.message} />
        {options.data?.items.length === 0 ? (
          <p className="text-sm">Không có buổi sắp tới của lớp khác cùng khóa học.</p>
        ) : (
          <Field label="Buổi học bù" hint="Lớp khác của cùng khóa học">
            <Select name="sessionId" required defaultValue="">
              <option value="">Chọn buổi</option>
              {options.data?.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {when(s.startsAt)} · {s.className} · {s.roomName}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={book.isPending || !options.data?.items.length}>
            Xác nhận đăng ký
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
