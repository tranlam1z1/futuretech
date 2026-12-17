'use client';

import { type CampaignView, campaignListSchema } from '@futuretech/contracts';
import { Button, Dialog, EmptyState, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded } from './common';

const money = (value: number) => `${value.toLocaleString('vi-VN')} đ`;

function CampaignDialog({ row, onClose }: { row?: CampaignView; onClose: () => void }) {
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend(
        row ? 'PUT' : 'POST',
        row ? `/campaigns/${row.id}` : '/campaigns',
        body,
        campaignListSchema,
      ),
    onSuccess: onClose,
  });
  return (
    <Dialog title={row ? 'Sửa chiến dịch' : 'Thêm chiến dịch'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          save.mutate({
            code: formText(data, 'code'),
            name: formText(data, 'name'),
            channel: formText(data, 'channel'),
            cost: Number(formText(data, 'cost') || 0),
            startDate: formText(data, 'startDate'),
            endDate: formText(data, 'endDate'),
          });
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Mã (trùng utm_campaign trên liên kết quảng cáo)">
          <Input name="code" required maxLength={150} defaultValue={row?.code} />
        </Field>
        <Field label="Tên chiến dịch">
          <Input name="name" required maxLength={150} defaultValue={row?.name} />
        </Field>
        <Field label="Kênh">
          <Input name="channel" required maxLength={50} defaultValue={row?.channel} />
        </Field>
        <Field label="Chi phí (đ)">
          <Input
            name="cost"
            type="number"
            min={0}
            step={1}
            required
            defaultValue={row?.cost ?? 0}
          />
        </Field>
        <Field label="Từ ngày">
          <Input name="startDate" type="date" required defaultValue={row?.startDate} />
        </Field>
        <Field label="Đến ngày">
          <Input name="endDate" type="date" required defaultValue={row?.endDate} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function CampaignsPanel() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<CampaignView | 'new'>();
  const campaigns = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiGet('/campaigns', campaignListSchema),
  });
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing('new')}>Thêm chiến dịch</Button>
      <Loaded query={campaigns}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có chiến dịch" />
          ) : (
            <ul className="space-y-3">
              {items.map((c) => (
                <li key={c.id} className={cardClass}>
                  <p className="font-medium">
                    {c.name} <span className="text-muted-foreground">({c.code})</span>
                  </p>
                  <p>
                    {c.channel} · {c.startDate} đến {c.endDate}
                  </p>
                  <p>
                    Chi phí {money(c.cost)} · {c.leads} lead · {c.enrolled} nhập học
                    {c.leads > 0 && ` · ${money(Math.round(c.cost / c.leads))}/lead`}
                    {c.enrolled > 0 && ` · CAC ${money(Math.round(c.cost / c.enrolled))}`}
                  </p>
                  {c.revenue !== null && (
                    <p>
                      Đã thu {money(c.revenue)}
                      {c.cost > 0 && ` · ROI ${Math.round(((c.revenue - c.cost) / c.cost) * 100)}%`}
                    </p>
                  )}
                  <Button variant="outline" onClick={() => setEditing(c)}>
                    Sửa
                  </Button>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
      {editing && (
        <CampaignDialog
          row={editing === 'new' ? undefined : editing}
          onClose={() => {
            setEditing(undefined);
            void client.invalidateQueries({ queryKey: ['campaigns'] });
          }}
        />
      )}
    </div>
  );
}
