'use client';

import { hostListSchema, hostSchema } from '@futuretech/contracts';
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

/** Domains teachers may open from a lesson. Everything else stays blocked. */
export function HostsPanel() {
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const hosts = useQuery({
    queryKey: ['allowed-hosts'],
    queryFn: () => apiGet('/allowed-hosts', hostListSchema),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['allowed-hosts'] });
  const create = useMutation({
    mutationFn: (input: { host: string; name: string; subdomains: boolean }) =>
      apiSend('POST', '/allowed-hosts', input, hostSchema),
    onSuccess: () => {
      setAdding(false);
      void refresh();
    },
  });
  const toggle = useMutation({
    mutationFn: (h: NonNullable<typeof hosts.data>['items'][number]) =>
      apiSend(
        'PATCH',
        `/allowed-hosts/${h.id}`,
        { name: h.name, subdomains: h.subdomains, active: !h.active, version: h.version },
        hostSchema,
      ),
    onSuccess: () => void refresh(),
  });
  if (hosts.isPending) return <LoadingState />;
  if (hosts.isError) {
    return <ErrorState description={hosts.error.message} onRetry={() => void hosts.refetch()} />;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Giáo viên chỉ mở được liên kết ngoài trong bài giảng nếu tên miền nằm trong danh sách này.
      </p>
      <Button onClick={() => setAdding(true)}>Thêm tên miền</Button>
      <FormError message={toggle.error?.message} />
      {hosts.data.items.length === 0 ? (
        <EmptyState title="Chưa duyệt tên miền nào" />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {hosts.data.items.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
              <span className="font-mono">{h.host}</span>
              <span>{h.name}</span>
              {h.subdomains && <span className="text-muted-foreground">gồm tên miền con</span>}
              <span className="ml-auto">{h.active ? 'Đang duyệt' : 'Đã tắt'}</span>
              <Button
                variant="outline"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(h)}
              >
                {h.active ? 'Tắt' : 'Bật'}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {adding && (
        <Dialog title="Thêm tên miền" onClose={() => setAdding(false)}>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              create.mutate({
                host: String(form.get('host') ?? '').trim(),
                name: String(form.get('name') ?? '').trim(),
                subdomains: form.get('subdomains') === 'on',
              });
            }}
          >
            <FormError message={create.error?.message} />
            <Field label="Tên miền" hint="Ví dụ: scratch.mit.edu">
              <Input name="host" required maxLength={253} />
            </Field>
            <Field label="Tên phần mềm">
              <Input name="name" required maxLength={200} />
            </Field>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" name="subdomains" /> Gồm cả tên miền con
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAdding(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={create.isPending}>
                Lưu
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
