'use client';

import {
  classDetailSchema,
  type ClassDetail,
  enrollmentHistorySchema,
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
import { z } from 'zod';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { dayKey, timeOf } from '../../lib/time';
import { AttachDialog } from './attach-dialog';
import { AddSessionDialog, EditClassDialog, TeachersDialog } from './class-edit';
import { MakeupCard } from './makeup-card';
import { EnrollDialog, ReasonDialog, RescheduleDialog, TransferDialog } from './dialogs';
import { ENROLLMENT_STATUS, SESSION_STATUS } from './status';

type Session = ClassDetail['sessions'][number];
type Enrollment = ClassDetail['enrollments'][number];
type Open =
  | { kind: 'enroll' | 'edit' | 'teachers' | 'add-session' }
  | { kind: 'reschedule' | 'cancel' | 'attach'; session: Session }
  | { kind: 'hold' | 'drop' | 'transfer' | 'history'; enrollment: Enrollment }
  | null;

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const autoResult = z.object({ assigned: z.number(), skipped: z.number() });

export function ClassView({ id }: { id: string }) {
  const client = useQueryClient();
  const [open, setOpen] = useState<Open>(null);
  const klass = useQuery({
    queryKey: ['class', id],
    queryFn: () => apiGet(`/classes/${id}`, classDetailSchema),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['class', id] });
  const inOrder = useMutation({
    mutationFn: () => apiSend('POST', `/classes/${id}/lessons/auto`, {}, autoResult),
    onSuccess: () => void refresh(),
  });
  if (klass.isPending) return <LoadingState />;
  if (klass.isError) {
    return <ErrorState description={klass.error.message} onRetry={() => void klass.refetch()} />;
  }
  const data = klass.data;
  const close = () => setOpen(null);
  const done = () => {
    close();
    void refresh();
  };
  const direct = (path: string) => () => apiAction(path).then(refresh);

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-lg font-semibold">{data.name}</h2>
        <p className="text-sm text-muted-foreground">
          {data.code} · {data.courseName} · {data.seatsTaken}/{data.capacity} học viên
          {!data.active && ' · đã ngừng'}
        </p>
        <p className="mt-2 text-sm">
          <Link
            href={`/staff/classes/${id}/assessment`}
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            Bài tập, điểm và chứng chỉ
          </Link>
        </p>
        <p className="mt-2 text-sm">
          Giáo viên: {data.teacher.name}
          {data.assistants.length > 0 &&
            ` · Trợ giảng: ${data.assistants.map((a) => a.name).join(', ')}`}
        </p>
        {data.canManage && (
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setOpen({ kind: 'edit' })}>
              Sửa lớp
            </Button>
            <Button variant="outline" onClick={() => setOpen({ kind: 'teachers' })}>
              Đổi giáo viên
            </Button>
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Buổi học</h2>
          {data.canManage && (
            <span className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={inOrder.isPending}
                onClick={() => inOrder.mutate()}
              >
                Gắn bài theo thứ tự
              </Button>
              {data.active && (
                <Button variant="outline" onClick={() => setOpen({ kind: 'add-session' })}>
                  Thêm buổi
                </Button>
              )}
            </span>
          )}
        </div>
        <FormError message={inOrder.error?.message} />
        {inOrder.data && (
          <p role="status" className="mb-2 text-sm">
            Đã gắn {inOrder.data.assigned} buổi, bỏ qua {inOrder.data.skipped} buổi
          </p>
        )}
        <ul className="divide-y divide-border">
          {data.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-medium">Buổi {s.number}</span>
              <span>
                {dayKey(s.startsAt).split('-').reverse().join('/')} {timeOf(s.startsAt)}–
                {timeOf(s.endsAt)}
              </span>
              <span className="text-muted-foreground">
                {s.roomName} · {s.teacherName}
              </span>
              <span className={s.status === 'CANCELLED' ? 'font-medium text-destructive' : ''}>
                {SESSION_STATUS[s.status]}
              </span>
              <span className="text-muted-foreground">
                {s.lessonTitle ? `Bài: ${s.lessonTitle}` : 'Chưa gắn bài'}
              </span>
              <Link
                href={`/staff/sessions/${s.id}`}
                className="inline-flex min-h-11 items-center text-primary underline"
              >
                Điểm danh
              </Link>
              {(s.status === 'TEACHING' || s.status === 'COMPLETED') && (
                <Link
                  href={`/staff/classes/${id}/report/${s.id}`}
                  className="inline-flex min-h-11 items-center text-primary underline"
                >
                  Báo cáo
                </Link>
              )}
              {data.canManage && (s.status === 'PLANNED' || s.status === 'CONFIRMED') && (
                <span className="flex flex-wrap gap-1">
                  <Button
                    variant="outline"
                    aria-label={`Gắn bài buổi ${s.number}`}
                    onClick={() => setOpen({ kind: 'attach', session: s })}
                  >
                    Gắn bài
                  </Button>
                  {s.status === 'PLANNED' && (
                    <Button
                      variant="outline"
                      aria-label={`Xác nhận buổi ${s.number}`}
                      onClick={direct(`/sessions/${s.id}/confirm`)}
                    >
                      Xác nhận
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    aria-label={`Đổi lịch buổi ${s.number}`}
                    onClick={() => setOpen({ kind: 'reschedule', session: s })}
                  >
                    Đổi lịch
                  </Button>
                  <Button
                    variant="outline"
                    aria-label={`Hủy buổi ${s.number}`}
                    onClick={() => setOpen({ kind: 'cancel', session: s })}
                  >
                    Hủy buổi
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Học viên</h2>
          {data.canManage && (
            <Button onClick={() => setOpen({ kind: 'enroll' })}>Ghi danh học viên</Button>
          )}
        </div>
        {data.enrollments.length === 0 && <EmptyState title="Chưa có học viên" />}
        <ul className="divide-y divide-border">
          {data.enrollments.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-medium">{e.studentName}</span>
              <span className="text-muted-foreground">{e.studentCode}</span>
              <span>{ENROLLMENT_STATUS[e.status]}</span>
              {e.overrides.length > 0 && (
                <span className="text-muted-foreground">(đã bỏ qua cảnh báo)</span>
              )}
              {data.canManage && <EnrollmentActions enrollment={e} onOpen={setOpen} run={direct} />}
            </li>
          ))}
        </ul>
      </Card>

      {data.canManage && <MakeupCard classId={id} />}

      {open?.kind === 'edit' && <EditClassDialog klass={data} onClose={close} onSaved={done} />}
      {open?.kind === 'teachers' && <TeachersDialog klass={data} onClose={close} onSaved={done} />}
      {open?.kind === 'add-session' && (
        <AddSessionDialog klass={data} onClose={close} onSaved={done} />
      )}
      {open?.kind === 'enroll' && <EnrollDialog classId={id} onClose={close} onSaved={done} />}
      {open?.kind === 'attach' && (
        <AttachDialog
          courseId={data.courseId}
          session={open.session}
          onClose={close}
          onSaved={done}
        />
      )}
      {open?.kind === 'reschedule' && (
        <RescheduleDialog
          session={open.session}
          branchId={data.branchId}
          onClose={close}
          onSaved={done}
        />
      )}
      {open?.kind === 'cancel' && (
        <ReasonDialog
          title={`Hủy buổi ${open.session.number}`}
          confirm="Hủy buổi"
          run={(reason) =>
            apiSend('POST', `/sessions/${open.session.id}/cancel`, { reason }, anything)
          }
          onClose={done}
        />
      )}
      {(open?.kind === 'hold' || open?.kind === 'drop') && (
        <ReasonDialog
          title={open.kind === 'hold' ? 'Bảo lưu' : 'Cho nghỉ học'}
          confirm={open.kind === 'hold' ? 'Bảo lưu' : 'Cho nghỉ học'}
          run={(reason) =>
            apiSend('POST', `/enrollments/${open.enrollment.id}/${open.kind}`, { reason }, anything)
          }
          onClose={done}
        />
      )}
      {open?.kind === 'transfer' && (
        <TransferDialog
          courseId={data.courseId}
          fromClassId={id}
          run={(toClassId, reason) =>
            apiSend(
              'POST',
              `/enrollments/${open.enrollment.id}/transfer`,
              { toClassId, reason },
              anything,
            )
          }
          onClose={done}
        />
      )}
      {open?.kind === 'history' && <HistoryDialog enrollment={open.enrollment} onClose={close} />}
    </div>
  );
}

function EnrollmentActions({
  enrollment: e,
  onOpen,
  run,
}: {
  enrollment: Enrollment;
  onOpen: (open: Open) => void;
  run: (path: string) => () => Promise<unknown>;
}) {
  const button = (label: string, onClick: () => unknown) => (
    <Button
      variant="outline"
      aria-label={`${label} ${e.studentName}`}
      onClick={() => void onClick()}
    >
      {label}
    </Button>
  );
  return (
    <span className="flex flex-wrap gap-1">
      {e.status === 'ACTIVE' && button('Giữ chỗ', () => onOpen({ kind: 'hold', enrollment: e }))}
      {e.status === 'HOLD' && button('Tiếp tục học', run(`/enrollments/${e.id}/resume`))}
      {(e.status === 'ACTIVE' || e.status === 'HOLD') &&
        button('Chuyển lớp', () => onOpen({ kind: 'transfer', enrollment: e }))}
      {e.status === 'ACTIVE' && button('Hoàn thành', run(`/enrollments/${e.id}/complete`))}
      {(e.status === 'ACTIVE' || e.status === 'HOLD' || e.status === 'PENDING') &&
        button('Cho nghỉ', () => onOpen({ kind: 'drop', enrollment: e }))}
      {button('Lịch sử', () => onOpen({ kind: 'history', enrollment: e }))}
    </span>
  );
}

function HistoryDialog({ enrollment, onClose }: { enrollment: Enrollment; onClose: () => void }) {
  const history = useQuery({
    queryKey: ['enrollment-history', enrollment.id],
    queryFn: () => apiGet(`/enrollments/${enrollment.id}/history`, enrollmentHistorySchema),
  });
  const LABELS: Record<string, string> = {
    'enrollment.created': 'Ghi danh',
    'enrollment.held': 'Bảo lưu',
    'enrollment.resumed': 'Tiếp tục học',
    'enrollment.dropped': 'Cho nghỉ',
    'enrollment.completed': 'Hoàn thành',
    'enrollment.transferred': 'Chuyển lớp',
  };
  return (
    <Dialog title={`Lịch sử của ${enrollment.studentName}`} onClose={onClose}>
      {history.isPending && <LoadingState />}
      <ul className="space-y-1 text-sm">
        {history.data?.items.map((event, index) => (
          <li key={index}>
            {new Date(event.at).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ·{' '}
            {LABELS[event.action] ?? event.action}
            {event.actorName && ` · ${event.actorName}`}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end">
        <Button onClick={onClose}>Đóng</Button>
      </div>
    </Dialog>
  );
}
