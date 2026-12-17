'use client';

import { staffDetailSchema, staffListSchema, timesheetListSchema } from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { today } from '../../lib/time';
import { cardClass, formText, Loaded } from './common';
import { RecordFiles } from './record-files';

const hours = (minutes: number) => (minutes / 60).toLocaleString('vi-VN');

export function Timesheets({ canApprove }: { canApprove: boolean }) {
  const client = useQueryClient();
  const [month, setMonth] = useState(today().slice(0, 7));
  const done = () => client.invalidateQueries({ queryKey: ['timesheets'] });
  const sheets = useQuery({
    queryKey: ['timesheets', month],
    queryFn: () => apiGet(`/timesheets?month=${month}`, timesheetListSchema),
  });
  const log = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiAction('/timesheets', body),
    onSuccess: done,
  });
  const approve = useMutation({
    mutationFn: (id: string) => apiAction(`/timesheets/${id}/approve`),
    onSuccess: done,
  });
  return (
    <section className="space-y-3" aria-label="Chấm công">
      <h2 className="text-lg font-semibold">Chấm công</h2>
      <form
        className={`${cardClass} flex flex-wrap items-end gap-3`}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          log.mutate({
            workDate: formText(data, 'workDate'),
            minutes: Math.round(Number(formText(data, 'hours')) * 60),
            note: formText(data, 'note') || null,
          });
        }}
      >
        <FormError message={log.error?.message ?? approve.error?.message} />
        <Field label="Ngày làm">
          <Input name="workDate" type="date" required max={today()} defaultValue={today()} />
        </Field>
        <Field label="Số giờ">
          <Input name="hours" type="number" min={0.25} max={24} step={0.25} required />
        </Field>
        <Field label="Ghi chú">
          <Input name="note" maxLength={500} />
        </Field>
        <Button type="submit" disabled={log.isPending}>
          Ghi công
        </Button>
      </form>
      <Field label="Tháng">
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value || month)} />
      </Field>
      <Loaded query={sheets}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có ngày công" />
          ) : (
            <>
              <p className="text-sm">
                Tổng đã duyệt:{' '}
                {hours(items.filter((i) => i.approved).reduce((sum, i) => sum + i.minutes, 0))} giờ
              </p>
              <ul className="space-y-2">
                {items.map((i) => (
                  <li key={i.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                    <span>{i.workDate}</span>
                    <span className="font-medium">{i.userName}</span>
                    <span>{hours(i.minutes)} giờ</span>
                    {i.note && <span className="text-muted-foreground">{i.note}</span>}
                    <span>{i.approved ? 'Đã duyệt' : 'Chờ duyệt'}</span>
                    {canApprove && !i.approved && (
                      <Button variant="outline" onClick={() => approve.mutate(i.id)}>
                        Duyệt
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )
        }
      </Loaded>
    </section>
  );
}

const DOCUMENT_LABELS = { CONTRACT: 'Hợp đồng', CERTIFICATE: 'Chứng chỉ' } as const;

function StaffDetail({ userId }: { userId: string }) {
  const client = useQueryClient();
  const key = ['staff-detail', userId];
  const detail = useQuery({
    queryKey: key,
    queryFn: () => apiGet(`/staff-profiles/${userId}/detail`, staffDetailSchema),
  });
  const add = useMutation({
    mutationFn: (body: object) =>
      apiSend('POST', `/staff-profiles/${userId}/documents`, body, staffDetailSchema),
    onSuccess: (data) => client.setQueryData(key, data),
  });
  return (
    <div className="space-y-2 border-t border-border pt-2">
      <Loaded query={detail}>
        {({ documents, sessions }) => (
          <>
            <h3 className="font-semibold">Hợp đồng, chứng chỉ</h3>
            {documents.map((d) => (
              <p key={d.id}>
                {DOCUMENT_LABELS[d.kind]}: {d.name}
                {d.startsOn ? ` · từ ${d.startsOn}` : ''}
                {d.endsOn ? ` · đến ${d.endsOn}` : ''}
              </p>
            ))}
            <h3 className="font-semibold">Lịch dạy 14 ngày tới</h3>
            {sessions.length === 0 && <p>Không có buổi dạy.</p>}
            {sessions.map((s) => (
              <p key={s.id}>
                {new Date(s.startsAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} ·{' '}
                {s.className} · {s.roomName}
              </p>
            ))}
          </>
        )}
      </Loaded>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          add.mutate(
            {
              kind: formText(data, 'kind'),
              name: formText(data, 'name'),
              startsOn: formText(data, 'startsOn') || null,
              endsOn: formText(data, 'endsOn') || null,
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <FormError message={add.error?.message} />
        <Field label="Loại">
          <Select name="kind" defaultValue="CONTRACT">
            <option value="CONTRACT">Hợp đồng</option>
            <option value="CERTIFICATE">Chứng chỉ</option>
          </Select>
        </Field>
        <Field label="Tên hoặc số hiệu">
          <Input name="name" required maxLength={150} />
        </Field>
        <Field label="Từ ngày">
          <Input name="startsOn" type="date" />
        </Field>
        <Field label="Đến ngày">
          <Input name="endsOn" type="date" />
        </Field>
        <Button type="submit" variant="outline" disabled={add.isPending}>
          Thêm
        </Button>
      </form>
      <RecordFiles owner="STAFF" ownerId={userId} canWrite />
    </div>
  );
}

export function StaffProfiles() {
  // Details load only for the people whose entry has been opened.
  const [opened, setOpened] = useState<string[]>([]);
  const client = useQueryClient();
  const staff = useQuery({
    queryKey: ['staff-profiles'],
    queryFn: () => apiGet('/staff-profiles', staffListSchema),
  });
  const save = useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: unknown }) =>
      apiSend('PUT', `/staff-profiles/${userId}`, body, staffListSchema),
    onSuccess: (data) => client.setQueryData(['staff-profiles'], data),
  });
  return (
    <section className="space-y-3" aria-label="Hồ sơ nhân sự">
      <h2 className="text-lg font-semibold">Hồ sơ nhân sự</h2>
      <FormError message={save.error?.message} />
      <Loaded query={staff}>
        {({ items }) => (
          <ul className="space-y-2">
            {items.map((s) => (
              <li key={s.userId}>
                <details
                  className={cardClass}
                  onToggle={(event) => {
                    if (event.currentTarget.open && !opened.includes(s.userId)) {
                      setOpened([...opened, s.userId]);
                    }
                  }}
                >
                  <summary className="min-h-11 cursor-pointer">
                    <span className="font-medium">{s.name}</span>{' '}
                    <span className="text-muted-foreground">
                      {s.profile?.title ?? 'Chưa có hồ sơ'} · {s.roles.join(', ')}
                    </span>
                  </summary>
                  <form
                    className="space-y-2 pt-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      save.mutate({
                        userId: s.userId,
                        body: {
                          title: formText(data, 'title'),
                          department: formText(data, 'department') || null,
                          hiredOn: formText(data, 'hiredOn') || null,
                          note: formText(data, 'note') || null,
                        },
                      });
                    }}
                  >
                    <Field label="Chức danh">
                      <Input
                        name="title"
                        required
                        maxLength={100}
                        defaultValue={s.profile?.title}
                      />
                    </Field>
                    <Field label="Phòng ban">
                      <Input
                        name="department"
                        maxLength={100}
                        defaultValue={s.profile?.department ?? ''}
                      />
                    </Field>
                    <Field label="Ngày vào làm">
                      <Input name="hiredOn" type="date" defaultValue={s.profile?.hiredOn ?? ''} />
                    </Field>
                    <Field label="Ghi chú">
                      <Input name="note" maxLength={1000} defaultValue={s.profile?.note ?? ''} />
                    </Field>
                    <Button type="submit" disabled={save.isPending}>
                      Lưu hồ sơ
                    </Button>
                  </form>
                  {opened.includes(s.userId) && <StaffDetail userId={s.userId} />}
                </details>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  );
}
