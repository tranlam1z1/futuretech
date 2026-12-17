'use client';

import {
  branchPageSchema,
  classStaffSchema,
  programTreeSchema,
  roomListSchema,
} from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiRequestError, apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { today } from '../../lib/time';
import { conflictText } from './status';

const WEEKDAYS = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];
const anything = {
  safeParse: (data: unknown) => ({ success: true as const, data: data as { id: string } }),
};

interface RuleRow {
  weekday: string;
  start: string;
  end: string;
  roomId: string;
}
const blank = (): RuleRow => ({ weekday: '1', start: '17:30', end: '19:00', roomId: '' });

/** Creates a class and all its sessions at once; a clash names what is in the way. */
export function ClassFormDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [branchId, setBranchId] = useState('');
  const [rules, setRules] = useState<RuleRow[]>([blank()]);
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchema),
  });
  const programs = useQuery({
    queryKey: ['programs'],
    queryFn: () => apiGet('/programs', programTreeSchema),
  });
  const rooms = useQuery({
    queryKey: ['rooms', branchId],
    queryFn: () => apiGet(`/rooms?branchId=${branchId}`, roomListSchema),
    enabled: branchId !== '',
  });
  const staff = useQuery({
    queryKey: ['class-staff', branchId],
    queryFn: () => apiGet(`/class-staff?branchId=${branchId}`, classStaffSchema),
    enabled: branchId !== '',
  });
  const create = useMutation({
    mutationFn: (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? '').trim();
      return apiSend(
        'POST',
        '/classes',
        {
          branchId,
          courseId: text('courseId'),
          code: text('code'),
          name: text('name'),
          capacity: Number(text('capacity')),
          teacherId: text('teacherId'),
          assistantIds: form.getAll('assistantId').map(String),
          startDate: text('startDate'),
          sessions: Number(text('sessions')),
          rules: rules.map((r) => ({ ...r, weekday: Number(r.weekday) })),
        },
        anything,
      );
    },
    onSuccess: (created) => onCreated(created.id),
  });
  const courses = (programs.data?.items ?? []).flatMap((p) =>
    p.courses.filter((c) => c.active).map((c) => ({ ...c, program: p.name })),
  );
  const people = staff.data?.items ?? [];
  const roomOptions = (rooms.data?.items ?? []).filter((r) => r.active);
  const error = create.error;
  const text =
    error instanceof ApiRequestError && error.code === 'SCHEDULE_CONFLICT'
      ? conflictText(error.details)
      : error?.message;
  const setRule = (index: number, patch: Partial<RuleRow>) =>
    setRules(rules.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  return (
    <Dialog title="Thêm lớp học" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(new FormData(event.currentTarget));
        }}
      >
        <FormError message={text} />
        <Field label="Cơ sở">
          <Select
            name="branchId"
            required
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setRules([blank()]);
            }}
          >
            <option value="">Chọn cơ sở</option>
            {branches.data?.items
              .filter((b) => b.active)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Khóa học">
          <Select name="courseId" required defaultValue="">
            <option value="">Chọn khóa học</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.program} · {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mã lớp">
            <Input name="code" required maxLength={20} />
          </Field>
          <Field label="Sĩ số tối đa">
            <Input name="capacity" type="number" min={1} max={60} required defaultValue={10} />
          </Field>
        </div>
        <Field label="Tên lớp">
          <Input name="name" required maxLength={150} />
        </Field>
        <Field label="Giáo viên">
          <Select name="teacherId" required defaultValue="" key={people.length}>
            <option value="">Chọn giáo viên</option>
            {people
              .filter((p) => p.role === 'TEACHER')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </Select>
        </Field>
        {people.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium">Trợ giảng (không bắt buộc)</legend>
            {people.map((p) => (
              <label key={p.id} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" name="assistantId" value={p.id} />
                {p.name}
              </label>
            ))}
          </fieldset>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ngày bắt đầu">
            <Input name="startDate" type="date" required defaultValue={today()} />
          </Field>
          <Field label="Số buổi">
            <Input name="sessions" type="number" min={1} max={200} required defaultValue={12} />
          </Field>
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Khung giờ hằng tuần</legend>
          {rules.map((rule, index) => (
            <div key={index} className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:items-end">
              <Field label={`Thứ (khung ${index + 1})`}>
                <Select
                  value={rule.weekday}
                  onChange={(e) => setRule(index, { weekday: e.target.value })}
                >
                  {WEEKDAYS.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={`Từ (khung ${index + 1})`}>
                <Input
                  type="time"
                  value={rule.start}
                  onChange={(e) => setRule(index, { start: e.target.value })}
                />
              </Field>
              <Field label={`Đến (khung ${index + 1})`}>
                <Input
                  type="time"
                  value={rule.end}
                  onChange={(e) => setRule(index, { end: e.target.value })}
                />
              </Field>
              <Field label={`Phòng (khung ${index + 1})`}>
                <Select
                  value={rule.roomId}
                  required
                  onChange={(e) => setRule(index, { roomId: e.target.value })}
                >
                  <option value="">Chọn phòng</option>
                  {roomOptions.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {rules.length > 1 && (
                <Button
                  variant="outline"
                  aria-label={`Bỏ khung ${index + 1}`}
                  onClick={() => setRules(rules.filter((_, i) => i !== index))}
                >
                  Bỏ
                </Button>
              )}
            </div>
          ))}
          <Button variant="outline" onClick={() => setRules([...rules, blank()])}>
            Thêm khung giờ
          </Button>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Tạo lớp
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
