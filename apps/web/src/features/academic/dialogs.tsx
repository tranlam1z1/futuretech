'use client';

import {
  classPageSchema,
  classStaffSchema,
  roomListSchema,
  type SessionItem,
  sessionItemSchema,
  studentPageSchema,
} from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiRequestError, apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { dayKey, instantOf, timeOf } from '../../lib/time';
import { conflictText } from './status';

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

function message(error: unknown): string | undefined {
  if (!(error instanceof ApiRequestError)) return undefined;
  return error.code === 'SCHEDULE_CONFLICT' ? conflictText(error.details) : error.message;
}

/** One reason, one button: hold, drop, cancel. The server records who and when. */
export function ReasonDialog({
  title,
  confirm,
  run,
  onClose,
}: {
  title: string;
  confirm: string;
  run: (reason: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const action = useMutation({ mutationFn: run, onSuccess: onClose });
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          action.mutate(text(new FormData(event.currentTarget), 'reason'));
        }}
      >
        <FormError message={message(action.error)} />
        <Field label="Lý do">
          <Input name="reason" required maxLength={300} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={action.isPending}>
            {confirm}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function RescheduleDialog({
  session,
  branchId,
  onClose,
  onSaved,
}: {
  session: SessionItem;
  branchId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const rooms = useQuery({
    queryKey: ['rooms', branchId],
    queryFn: () => apiGet(`/rooms?branchId=${branchId}`, roomListSchema),
  });
  const staff = useQuery({
    queryKey: ['class-staff', branchId],
    queryFn: () => apiGet(`/class-staff?branchId=${branchId}`, classStaffSchema),
  });
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const date = text(form, 'date');
      return apiSend(
        'PATCH',
        `/sessions/${session.id}`,
        {
          startsAt: instantOf(date, text(form, 'start')),
          endsAt: instantOf(date, text(form, 'end')),
          roomId: text(form, 'roomId'),
          teacherId: text(form, 'teacherId'),
          reason: text(form, 'reason'),
          version: session.version,
        },
        sessionItemSchema,
      );
    },
    onSuccess: onSaved,
  });
  return (
    <Dialog title={`Đổi lịch buổi ${session.number}`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={message(save.error)} />
        <Field label="Ngày">
          <Input name="date" type="date" required defaultValue={dayKey(session.startsAt)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Từ giờ">
            <Input name="start" type="time" required defaultValue={timeOf(session.startsAt)} />
          </Field>
          <Field label="Đến giờ">
            <Input name="end" type="time" required defaultValue={timeOf(session.endsAt)} />
          </Field>
        </div>
        <Field label="Phòng">
          <Select key={rooms.data?.items.length} name="roomId" defaultValue={session.roomId}>
            {(rooms.data?.items ?? [])
              .filter((r) => r.active || r.id === session.roomId)
              .map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Giáo viên" hint="Chọn người khác để có giáo viên dạy thay buổi này">
          <Select key={staff.data?.items.length} name="teacherId" defaultValue={session.teacherId}>
            {(staff.data?.items ?? []).map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Lý do">
          <Input name="reason" required maxLength={300} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

const WARNINGS: Record<string, string> = {
  AGE: 'Học viên ngoài độ tuổi của khóa.',
  PREREQUISITE: 'Học viên chưa hoàn thành khóa tiên quyết.',
};

export function EnrollDialog({
  classId,
  onClose,
  onSaved,
}: {
  classId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<{ id: string; name: string }>();
  const found = useQuery({
    queryKey: ['students', 'pick', search],
    queryFn: () =>
      apiGet(`/students?search=${encodeURIComponent(search)}&pageSize=10`, studentPageSchema),
    enabled: search.trim().length >= 2,
  });
  const enroll = useMutation({
    mutationFn: (overrideWarnings: boolean) =>
      apiSend(
        'POST',
        `/classes/${classId}/enrollments`,
        { studentId: chosen!.id, overrideWarnings: overrideWarnings || undefined },
        anything,
      ),
    onSuccess: onSaved,
  });
  const warnings =
    enroll.error instanceof ApiRequestError && enroll.error.code === 'WARNINGS'
      ? enroll.error.details.map((d) => WARNINGS[(d as { warning: string }).warning] ?? '')
      : [];
  const refused = warnings.length === 0 ? message(enroll.error) : undefined;

  return (
    <Dialog title="Ghi danh học viên" onClose={onClose}>
      <div className="space-y-3">
        <FormError message={refused} />
        {!chosen && (
          <>
            <Field label="Tìm học viên" hint="Tên hoặc mã HV, ít nhất 2 ký tự">
              <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            <ul>
              {found.data?.items
                .filter((s) => s.active)
                .map((student) => (
                  <li key={student.id}>
                    <Button
                      variant="outline"
                      className="my-1 w-full justify-start"
                      aria-label={`Chọn ${student.name}`}
                      onClick={() => setChosen({ id: student.id, name: student.name })}
                    >
                      {student.name} · {student.code}
                    </Button>
                  </li>
                ))}
            </ul>
          </>
        )}
        {chosen && <p className="font-medium">{chosen.name}</p>}
        {warnings.length > 0 && (
          <div role="alert" className="rounded-md border border-border p-3 text-sm">
            {warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
            <p className="mt-1">Việc bỏ qua cảnh báo sẽ được ghi lại.</p>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          {warnings.length > 0 ? (
            <Button disabled={enroll.isPending} onClick={() => enroll.mutate(true)}>
              Vẫn ghi danh
            </Button>
          ) : (
            <Button disabled={!chosen || enroll.isPending} onClick={() => enroll.mutate(false)}>
              Ghi danh
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/** Another class of the same course. */
export function TransferDialog({
  courseId,
  fromClassId,
  run,
  onClose,
}: {
  courseId: string;
  fromClassId: string;
  run: (toClassId: string, reason: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const classes = useQuery({
    queryKey: ['classes', 'transfer'],
    queryFn: () => apiGetAll('/classes', classPageSchema),
  });
  const move = useMutation({
    mutationFn: (form: FormData) => run(text(form, 'toClassId'), text(form, 'reason')),
    onSuccess: onClose,
  });
  const options = (classes.data?.items ?? []).filter(
    (c) => c.courseId === courseId && c.id !== fromClassId && c.active,
  );
  return (
    <Dialog title="Chuyển lớp" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          move.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={message(move.error)} />
        <Field label="Lớp mới" hint="Chỉ các lớp khác của cùng khóa học">
          <Select name="toClassId" required defaultValue="">
            <option value="">Chọn lớp</option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name} ({c.seatsTaken}/{c.capacity})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Lý do">
          <Input name="reason" required maxLength={300} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={move.isPending}>
            Chuyển lớp
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
