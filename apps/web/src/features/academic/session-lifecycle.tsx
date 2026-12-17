'use client';

import type { SessionDetail } from '@futuretech/contracts';
import { Button, Dialog, FormError } from '@futuretech/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiAction } from '../../lib/api-client';
import { useMe } from '../auth/use-me';
import { SESSION_STATUS } from './status';

/**
 * Status of one session and the next step for whoever may take it. The server decides the time
 * window and permission; a refusal is shown as returned.
 */
export function SessionLifecycle({ session }: { session: SessionDetail }) {
  const client = useQueryClient();
  const me = useMe();
  const mayReport =
    (session.status === 'TEACHING' || session.status === 'COMPLETED') &&
    me.data?.permissions.includes('assessment:work');
  const [confirming, setConfirming] = useState(false);
  // When the page was opened; the server checks the time again.
  const [openedAt] = useState(() => Date.now());
  const move = useMutation({
    mutationFn: (step: 'confirm' | 'start' | 'complete') =>
      apiAction(`/sessions/${session.id}/${step}`),
    onSuccess: () => {
      setConfirming(false);
      // Starting pins the lesson version, and class pages list the status.
      for (const key of [
        ['session', session.id],
        ['session-lesson', session.id],
        ['class', session.classId],
        ['sessions'],
        ['teacher-dashboard'],
      ]) {
        void client.invalidateQueries({ queryKey: key });
      }
    },
  });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span role="status">
          Trạng thái: <strong>{SESSION_STATUS[session.status]}</strong>
        </span>
        {session.status === 'PLANNED' &&
          (session.canManage ? (
            <Button disabled={move.isPending} onClick={() => move.mutate('confirm')}>
              Xác nhận buổi
            </Button>
          ) : (
            <span className="text-muted-foreground">
              Học vụ cần xác nhận buổi trước khi bắt đầu.
            </span>
          ))}
        {session.status === 'CONFIRMED' && session.canRecord && (
          <Button disabled={move.isPending} onClick={() => move.mutate('start')}>
            Bắt đầu buổi học
          </Button>
        )}
        {(session.status === 'PLANNED' || session.status === 'CONFIRMED') &&
          session.canManage &&
          new Date(session.endsAt).getTime() < openedAt && (
            <Button variant="outline" disabled={move.isPending} onClick={() => setConfirming(true)}>
              Hoàn thành buổi đã qua
            </Button>
          )}
        {session.status === 'TEACHING' && session.canRecord && (
          <Button disabled={move.isPending} onClick={() => setConfirming(true)}>
            Hoàn thành buổi học
          </Button>
        )}
        {mayReport && (
          <Link
            href={`/staff/classes/${session.classId}/report/${session.id}`}
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            Báo cáo sau buổi
          </Link>
        )}
      </div>
      {session.status === 'CANCELLED' && session.cancelReason && (
        <p className="text-sm">Lý do hủy: {session.cancelReason}</p>
      )}
      {!confirming && <FormError message={move.error?.message} />}
      {confirming && (
        <Dialog title={`Hoàn thành buổi ${session.number}`} onClose={() => setConfirming(false)}>
          <p className="mb-3 text-sm">
            Sau khi hoàn thành, buổi không mở lại được. Hãy kiểm tra điểm danh trước.
            {session.status !== 'TEACHING' &&
              ' Buổi chưa được bắt đầu; chỉ hoàn thành được khi đã điểm danh.'}
          </p>
          <FormError message={move.error?.message} />
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Để sau
            </Button>
            <Button disabled={move.isPending} onClick={() => move.mutate('complete')}>
              Hoàn thành buổi học
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
