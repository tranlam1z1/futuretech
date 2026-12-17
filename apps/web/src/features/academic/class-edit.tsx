'use client';

import { type ClassDetail, classStaffSchema, roomListSchema } from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiRequestError, apiGet, apiSend } from '../../lib/api-client';
import { instantOf, today } from '../../lib/time';
import { conflictText } from './status';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

interface Props {
  klass: ClassDetail;
  onClose: () => void;
  onSaved: () => void;
}

function useStaff(branchId: string) {
  return useQuery({
    queryKey: ['class-staff', branchId],
    queryFn: () => apiGet(`/class-staff?branchId=${branchId}`, classStaffSchema),
  });
}

/** A dialog form that keeps what was typed when the server refuses it. */
function SaveDialog({
  title,
  save,
  onClose,
  onSaved,
  children,
}: {
  title: string;
  save: (form: FormData) => Promise<unknown>;
  onClose: () => void;
  onSaved: () => void;
  children: ReactNode;
}) {
  const action = useMutation({ mutationFn: save, onSuccess: onSaved });
  const error = action.error;
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          action.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError
          message={
            error instanceof ApiRequestError && error.code === 'SCHEDULE_CONFLICT'
              ? conflictText(error.details)
              : error?.message
          }
        />
        {children}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={action.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function EditClassDialog({ klass, onClose, onSaved }: Props) {
  return (
    <SaveDialog
      title="Sửa lớp"
      onClose={onClose}
      onSaved={onSaved}
      save={(form) =>
        apiSend(
          'PATCH',
          `/classes/${klass.id}`,
          {
            name: String(form.get('name')).trim(),
            capacity: Number(form.get('capacity')),
            active: form.get('active') === 'true',
            meetingUrl: String(form.get('meetingUrl') ?? '').trim() || null,
            version: klass.version,
          },
          anything,
        )
      }
    >
      <Field label="Tên lớp">
        <Input name="name" required maxLength={150} defaultValue={klass.name} />
      </Field>
      <Field label="Sĩ số tối đa">
        <Input
          name="capacity"
          type="number"
          min={1}
          max={60}
          required
          defaultValue={klass.capacity}
        />
      </Field>
      <Field label="Liên kết lớp trực tuyến (https)" hint="Để trống nếu học tại cơ sở">
        <Input name="meetingUrl" type="url" maxLength={500} defaultValue={klass.meetingUrl ?? ''} />
      </Field>
      <Field label="Trạng thái">
        <Select name="active" defaultValue={String(klass.active)}>
          <option value="true">Đang mở</option>
          <option value="false">Ngừng</option>
        </Select>
      </Field>
    </SaveDialog>
  );
}

export function TeachersDialog({ klass, onClose, onSaved }: Props) {
  const staff = useStaff(klass.branchId);
  const people = staff.data?.items ?? [];
  const assistants = new Set(klass.assistants.map((a) => a.id));
  return (
    <SaveDialog
      title="Đổi giáo viên"
      onClose={onClose}
      onSaved={onSaved}
      save={(form) =>
        apiSend(
          'PUT',
          `/classes/${klass.id}/teachers`,
          {
            teacherId: String(form.get('teacherId')),
            assistantIds: form.getAll('assistantId').map(String),
          },
          anything,
        )
      }
    >
      {/* Keyed so the defaults apply once the staff list has arrived. */}
      <div key={people.length} className="space-y-3">
        <Field label="Giáo viên chính" hint="Các buổi chưa diễn ra chuyển sang giáo viên mới">
          <Select name="teacherId" required defaultValue={klass.teacher.id}>
            {people
              .filter((p) => p.role === 'TEACHER')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </Select>
        </Field>
        <fieldset>
          <legend className="text-sm font-medium">Trợ giảng</legend>
          {people.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="assistantId"
                value={p.id}
                defaultChecked={assistants.has(p.id)}
              />
              {p.name}
            </label>
          ))}
        </fieldset>
      </div>
    </SaveDialog>
  );
}

export function AddSessionDialog({ klass, onClose, onSaved }: Props) {
  const staff = useStaff(klass.branchId);
  const rooms = useQuery({
    queryKey: ['rooms', klass.branchId],
    queryFn: () => apiGet(`/rooms?branchId=${klass.branchId}`, roomListSchema),
  });
  return (
    <SaveDialog
      title="Thêm buổi học"
      onClose={onClose}
      onSaved={onSaved}
      save={(form) => {
        const text = (name: string) => String(form.get(name) ?? '');
        return apiSend(
          'POST',
          `/classes/${klass.id}/sessions`,
          {
            startsAt: instantOf(text('date'), text('start')),
            endsAt: instantOf(text('date'), text('end')),
            roomId: text('roomId'),
            teacherId: text('teacherId'),
          },
          anything,
        );
      }}
    >
      <p className="text-sm text-muted-foreground">
        Buổi bổ sung không thay đổi học phí hay số buổi đã mua.
      </p>
      <Field label="Ngày">
        <Input name="date" type="date" required min={today()} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Từ giờ">
          <Input name="start" type="time" required />
        </Field>
        <Field label="Đến giờ">
          <Input name="end" type="time" required />
        </Field>
      </div>
      <Field label="Phòng">
        <Select name="roomId" required defaultValue="">
          <option value="">Chọn phòng</option>
          {rooms.data?.items
            .filter((r) => r.active)
            .map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Giáo viên">
        <Select
          key={staff.data?.items.length}
          name="teacherId"
          required
          defaultValue={klass.teacher.id}
        >
          {staff.data?.items.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
      </Field>
    </SaveDialog>
  );
}
