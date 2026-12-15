'use client';

import { assigneesSchema, trialSchema, trialSessionsSchema } from '@futuretech/contracts';
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
  Select,
} from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { dayKey, instantOf, timeOf } from '../../lib/time';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function BookTrialDialog({
  leadId,
  branchId,
  onClose,
  onSaved,
}: {
  leadId: string;
  branchId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const sessions = useQuery({
    queryKey: ['trial-sessions', branchId],
    queryFn: () => apiGet(`/leads/trial-sessions?branchId=${branchId}`, trialSessionsSchema),
  });
  const book = useMutation({
    mutationFn: (sessionId: string) =>
      apiSend('POST', `/leads/${leadId}/trials`, { sessionId }, trialSchema),
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });
  return (
    <Dialog title="Đặt lịch học thử" onClose={onClose}>
      {sessions.isPending && <LoadingState />}
      {sessions.isError && (
        <ErrorState description={sessions.error.message} onRetry={() => void sessions.refetch()} />
      )}
      {sessions.data && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            book.mutate(String(new FormData(event.currentTarget).get('sessionId')));
          }}
        >
          <FormError message={book.error?.message} />
          <Field
            label="Buổi học"
            hint={
              sessions.data.items.length === 0
                ? 'Chưa có buổi học nào trong 30 ngày tới'
                : undefined
            }
          >
            <Select name="sessionId" required defaultValue="">
              <option value="" disabled>
                Chọn buổi học
              </option>
              {sessions.data.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {dayKey(s.startsAt).split('-').reverse().join('/')} {timeOf(s.startsAt)} ·{' '}
                  {s.className} (buổi {s.number})
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={book.isPending}>
              Đặt lịch
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

export function TaskDialog({
  leadId,
  branchId,
  onClose,
  onSaved,
}: {
  leadId: string;
  branchId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const assignees = useQuery({
    queryKey: ['assignees', branchId],
    queryFn: () => apiGet(`/leads/assignees?branchId=${branchId}`, assigneesSchema),
  });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiSend('POST', '/tasks', body, anything),
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });
  return (
    <Dialog title="Thêm việc cần làm" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save.mutate({
            leadId,
            assigneeId: String(form.get('assigneeId')),
            title: String(form.get('title')).trim(),
            dueAt: instantOf(String(form.get('date')), String(form.get('time'))),
          });
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Việc cần làm">
          <Input name="title" required maxLength={200} />
        </Field>
        <Field label="Giao cho">
          <Select name="assigneeId" required defaultValue="">
            <option value="" disabled>
              Chọn người nhận
            </option>
            {assignees.data?.items.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hạn (ngày)">
          <Input name="date" type="date" required />
        </Field>
        <Field label="Hạn (giờ)">
          <Input name="time" type="time" required defaultValue="17:00" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Giao việc
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function EnrollDialog({
  leadId,
  version,
  childName,
  childBirthDate,
  onClose,
  onSaved,
}: {
  leadId: string;
  version: number;
  childName: string | null;
  childBirthDate: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', `/leads/${leadId}/enroll`, { ...body, version }, anything),
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });
  return (
    <Dialog title="Nhập học" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save.mutate({
            childName: String(form.get('childName')).trim(),
            childBirthDate: String(form.get('childBirthDate')),
            relationship: String(form.get('relationship')),
            useExisting: form.get('useExisting') === 'on',
          });
        }}
      >
        <p className="text-sm text-muted-foreground">
          Tạo hồ sơ học viên và phụ huynh. Nhân viên xác minh phụ huynh sau ở màn Học viên.
        </p>
        <FormError message={save.error?.message} />
        <Field label="Họ tên học viên">
          <Input name="childName" required maxLength={100} defaultValue={childName ?? ''} />
        </Field>
        <Field label="Ngày sinh">
          <Input name="childBirthDate" type="date" required defaultValue={childBirthDate ?? ''} />
        </Field>
        <Field label="Người liên hệ là">
          <Select name="relationship" defaultValue="MOTHER">
            <option value="MOTHER">Mẹ</option>
            <option value="FATHER">Bố</option>
            <option value="OTHER">Người khác</option>
          </Select>
        </Field>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="useExisting" /> Số điện thoại này đã có hồ sơ phụ huynh: đúng
          là cùng một người
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Tạo hồ sơ học viên
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
