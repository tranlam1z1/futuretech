'use client';

import {
  financeReportSchema,
  paymentResultSchema,
  receivableListSchema,
} from '@futuretech/contracts';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
  Select,
  Table,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { z } from 'zod';
import { apiGet, apiSend } from '../../lib/api-client';
import { METHOD_LABELS, RECEIVABLE_LABELS, vnd } from './format';

type Row = z.infer<typeof receivableListSchema>['items'][number];

function MoneyDialog({ row, refund, onClose }: { row: Row; refund: boolean; onClose: () => void }) {
  const client = useQueryClient();
  // One key per opened dialog: pressing the button twice, or retrying after a timeout, records one receipt.
  const [key] = useState(() => crypto.randomUUID());
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const text = (n: string) => String(form.get(n) ?? '').trim();
      return apiSend(
        'POST',
        `/receivables/${row.id}/${refund ? 'refunds' : 'payments'}`,
        {
          amount: Number(text('amount')),
          method: text('method'),
          reference: text('reference') || undefined,
          ...(refund ? { reason: text('reason') } : {}),
          idempotencyKey: key,
        },
        paymentResultSchema,
      );
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['receivables'] });
      void client.invalidateQueries({ queryKey: ['contracts'] });
      onClose();
    },
  });
  const left = refund ? row.paid : row.amount - row.paid;
  return (
    <Dialog
      title={`${refund ? 'Hoàn phí' : 'Ghi thu'} – ${row.studentName}, đợt ${row.seq}`}
      onClose={onClose}
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <p className="text-sm text-muted-foreground">
          {refund ? 'Đã thu' : 'Còn phải thu'}: {vnd(left)}. Phiếu đã ghi không sửa hay xóa được.
        </p>
        <Field label="Số tiền (đồng)">
          <Input
            name="amount"
            type="number"
            min={1}
            max={left}
            step={1}
            defaultValue={left}
            required
          />
        </Field>
        <Field label="Hình thức">
          <Select name="method" defaultValue="CASH">
            {Object.entries(METHOD_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mã tham chiếu (nếu có)">
          <Input name="reference" maxLength={100} />
        </Field>
        {refund && (
          <Field label="Lý do hoàn phí">
            <Input name="reason" required minLength={3} maxLength={300} />
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {refund ? 'Ghi hoàn phí' : 'Ghi thu'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ReceivablesPanel({
  canManage,
  canRefund,
}: {
  canManage: boolean;
  canRefund: boolean;
}) {
  const [status, setStatus] = useState('');
  const [action, setAction] = useState<{ row: Row; refund: boolean }>();
  const q = status ? `?status=${status}` : '';
  const list = useQuery({
    queryKey: ['receivables', status],
    queryFn: () => apiGet(`/receivables${q}`, receivableListSchema),
  });
  const totals = useQuery({
    queryKey: ['finance-report'],
    queryFn: () => apiGet('/reports/finance', financeReportSchema),
  });
  return (
    <div className="space-y-4">
      {totals.data && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ['Đã ký (30 ngày)', totals.data.totals.contracted],
              ['Đã thu (30 ngày)', totals.data.totals.collected],
              ['Còn phải thu', totals.data.totals.outstanding],
              ['Quá hạn', totals.data.totals.overdue],
            ] as const
          ).map(([label, value]) => (
            <Card key={label}>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="text-xl font-semibold">{vnd(value)}</p>
            </Card>
          ))}
        </div>
      )}
      <Card>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <Field label="Lọc theo trạng thái">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tất cả</option>
              {Object.entries(RECEIVABLE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <p className="text-sm text-muted-foreground">
            Công nợ không tự khóa việc học của học viên.
          </p>
        </div>
        {list.isPending && <LoadingState />}
        {list.isError && (
          <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />
        )}
        {list.data?.items.length === 0 && (
          <EmptyState title="Không có khoản thu" description="Không có khoản nào khớp bộ lọc." />
        )}
        {list.data && list.data.items.length > 0 && (
          <Table
            label="Công nợ"
            headers={[
              'HĐ',
              'Học viên',
              'Lớp',
              'Đợt',
              'Hạn',
              'Phải thu',
              'Đã thu',
              'Trạng thái',
              '',
            ]}
          >
            {list.data.items.map((r) => (
              <tr key={r.id}>
                <td>{r.contractNumber}</td>
                <td>{r.studentName}</td>
                <td>{r.className}</td>
                <td>{r.seq}</td>
                <td>{r.dueDate}</td>
                <td>{vnd(r.amount)}</td>
                <td>{vnd(r.paid)}</td>
                <td className={r.status === 'OVERDUE' ? 'text-destructive' : undefined}>
                  {RECEIVABLE_LABELS[r.status]}
                </td>
                <td className="space-x-2 whitespace-nowrap">
                  {canManage && r.paid < r.amount && (
                    <Button variant="outline" onClick={() => setAction({ row: r, refund: false })}>
                      Ghi thu
                    </Button>
                  )}
                  {canRefund && r.paid > 0 && (
                    <Button variant="outline" onClick={() => setAction({ row: r, refund: true })}>
                      Hoàn phí
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {action && (
        <MoneyDialog row={action.row} refund={action.refund} onClose={() => setAction(undefined)} />
      )}
    </div>
  );
}
