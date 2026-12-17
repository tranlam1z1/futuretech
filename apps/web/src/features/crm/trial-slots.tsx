'use client';

import { trialSlotListSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { BranchField, cardClass, formText, Loaded } from '../operations/common';

const when = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

export function TrialSlotSection() {
  const client = useQueryClient();
  const slots = useQuery({
    queryKey: ['trial-slots'],
    queryFn: () => apiGet('/trial-slots', trialSlotListSchema),
  });
  const save = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      apiSend(path ? 'PUT' : 'POST', `/trial-slots${path}`, body, trialSlotListSchema),
    onSuccess: (data) => client.setQueryData(['trial-slots'], data),
  });
  // BranchField keeps its own value, so the form's change event is what tells the teacher list.
  const [branchId, setBranchId] = useState('');
  const teachers = slots.data?.teachers.filter((p) => !branchId || p.branchId === branchId) ?? [];
  return (
    <section className="space-y-3" aria-label="Khung giờ học thử">
      <h2 className="text-lg font-semibold">Khung giờ học thử trên website</h2>
      <FormError message={save.error?.message} />
      <form
        className={`${cardClass} flex flex-wrap items-end gap-3`}
        onChange={(event) => setBranchId(formText(new FormData(event.currentTarget), 'branchId'))}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          save.mutate(
            {
              path: '',
              body: {
                branchId: formText(data, 'branchId'),
                // The form is in Vietnam time whatever the computer is set to.
                startsAt: new Date(`${formText(data, 'startsAt')}:00+07:00`).toISOString(),
                title: formText(data, 'title'),
                capacity: Number(formText(data, 'capacity')),
                teacherId: formText(data, 'teacherId') || undefined,
              },
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <BranchField />
        <Field label="Thời gian">
          <Input name="startsAt" type="datetime-local" required />
        </Field>
        <Field label="Giáo viên">
          <Select name="teacherId" defaultValue="">
            <option value="">Chưa phân công</option>
            {teachers.map((p) => (
              <option key={`${p.id}-${p.branchId}`} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nội dung">
          <Input name="title" required maxLength={150} />
        </Field>
        <Field label="Số chỗ">
          <Input name="capacity" type="number" min={1} max={100} defaultValue={6} required />
        </Field>
        <Button type="submit" disabled={save.isPending}>
          Thêm khung giờ
        </Button>
      </form>
      <Loaded query={slots}>
        {({ items }) => (
          <ul className="space-y-2">
            {items.map((s) => (
              <li key={s.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                <span className="font-medium">{when(s.startsAt)}</span>
                <span>
                  {s.branchName} · {s.title}
                  {s.teacherName && ` · ${s.teacherName}`} · {s.leads.length}/{s.capacity}
                  {!s.active && ' · đã đóng'}
                </span>
                {s.leads.map((l) => (
                  <Link key={l.id} href={`/staff/leads/${l.id}`} className="underline">
                    {l.parentName}
                  </Link>
                ))}
                <Button
                  variant="outline"
                  className="ml-auto"
                  disabled={save.isPending}
                  onClick={() => save.mutate({ path: `/${s.id}`, body: { active: !s.active } })}
                >
                  {s.active ? 'Đóng đăng ký' : 'Mở đăng ký'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  );
}
