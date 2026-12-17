'use client';

import { type EquipmentView, equipmentListSchema } from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { BranchField, cardClass, formText, Loaded } from './common';

/** Every write answers with the fresh list, which replaces the cached one. */
function useWrite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT'; path: string; body: unknown }) =>
      apiSend(method, path, body, equipmentListSchema),
    onSuccess: (data) => client.setQueryData(['equipment'], data),
  });
}

function Item({ item }: { item: EquipmentView }) {
  const write = useWrite();
  return (
    <li className={`${cardClass} space-y-2`}>
      <p className="font-medium">
        {item.name} <span className="text-muted-foreground">({item.code})</span>
        {!item.active && ' · Ngừng dùng'}
      </p>
      <p>
        Còn {item.available}/{item.quantity}
      </p>
      <FormError message={write.error?.message} />
      {item.loans.map((l) => (
        <p key={l.id} className="flex flex-wrap items-center gap-2">
          {l.borrower} mượn {l.quantity}
          {l.dueDate ? `, hẹn trả ${l.dueDate}` : ''}
          {l.note ? ` (${l.note})` : ''}
          <Button
            variant="outline"
            disabled={write.isPending}
            onClick={() =>
              write.mutate({ method: 'POST', path: `/equipment-loans/${l.id}/return`, body: {} })
            }
          >
            Đã trả
          </Button>
        </p>
      ))}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          write.mutate(
            {
              method: 'POST',
              path: `/equipment/${item.id}/loans`,
              body: {
                borrower: formText(data, 'borrower'),
                quantity: Number(formText(data, 'quantity')),
                dueDate: formText(data, 'dueDate') || null,
              },
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <Field label="Người mượn">
          <Input name="borrower" required maxLength={150} />
        </Field>
        <Field label="Số lượng">
          <Input name="quantity" type="number" min={1} defaultValue={1} required />
        </Field>
        <Field label="Hẹn trả">
          <Input name="dueDate" type="date" />
        </Field>
        <Button type="submit" variant="outline" disabled={write.isPending || item.available < 1}>
          Cho mượn
        </Button>
      </form>
      {item.checks.map((c) => (
        <p key={c.id} className="text-muted-foreground">
          {new Date(c.createdAt).toLocaleDateString('vi-VN')} ·{' '}
          {c.kind === 'COUNT' ? `Kiểm kê: đếm ${c.counted}, sổ sách ${c.expected}` : 'Bảo trì'}
          {c.note ? ` · ${c.note}` : ''}
        </p>
      ))}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const counted = formText(data, 'counted');
          write.mutate(
            {
              method: 'POST',
              path: `/equipment/${item.id}/checks`,
              body: {
                kind: formText(data, 'kind'),
                counted: counted ? Number(counted) : null,
                note: formText(data, 'note') || null,
              },
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <Field label="Ghi nhận">
          <Select name="kind" defaultValue="COUNT">
            <option value="COUNT">Kiểm kê</option>
            <option value="MAINTENANCE">Bảo trì</option>
          </Select>
        </Field>
        <Field label="Số đếm được (kiểm kê)">
          <Input name="counted" type="number" min={0} />
        </Field>
        <Field label="Ghi chú">
          <Input name="note" maxLength={500} />
        </Field>
        <Button type="submit" variant="outline" disabled={write.isPending}>
          Ghi
        </Button>
      </form>
      <form
        key={item.version}
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          write.mutate({
            method: 'PUT',
            path: `/equipment/${item.id}`,
            body: {
              code: item.code,
              name: item.name,
              quantity: Number(formText(data, 'quantity')),
              active: data.get('active') === 'on',
              version: item.version,
            },
          });
        }}
      >
        <Field label="Tổng số">
          <Input name="quantity" type="number" min={0} defaultValue={item.quantity} required />
        </Field>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={item.active} /> Đang dùng
        </label>
        <Button type="submit" variant="outline" disabled={write.isPending}>
          Cập nhật
        </Button>
      </form>
    </li>
  );
}

export function EquipmentPanel() {
  const write = useWrite();
  const equipment = useQuery({
    queryKey: ['equipment'],
    queryFn: () => apiGet('/equipment', equipmentListSchema),
  });
  return (
    <div className="space-y-4">
      <details className={cardClass}>
        <summary className="min-h-11 cursor-pointer font-medium">Thêm thiết bị, bộ kit</summary>
        <form
          className="space-y-3 pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            write.mutate(
              {
                method: 'POST',
                path: '/equipment',
                body: {
                  branchId: formText(data, 'branchId'),
                  code: formText(data, 'code'),
                  name: formText(data, 'name'),
                  quantity: Number(formText(data, 'quantity')),
                },
              },
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <FormError message={write.error?.message} />
          <BranchField />
          <Field label="Mã">
            <Input name="code" required maxLength={40} />
          </Field>
          <Field label="Tên">
            <Input name="name" required maxLength={150} />
          </Field>
          <Field label="Số lượng">
            <Input name="quantity" type="number" min={0} required />
          </Field>
          <Button type="submit" disabled={write.isPending}>
            Thêm
          </Button>
        </form>
      </details>
      <Loaded query={equipment}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có thiết bị" />
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <Item key={item.id} item={item} />
              ))}
            </ul>
          )
        }
      </Loaded>
    </div>
  );
}
