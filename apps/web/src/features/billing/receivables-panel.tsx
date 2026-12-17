'use client';

import {
  financeReportSchema,
  paymentResultSchema,
  receivableListSchema,
  refundQuoteSchema,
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
  Pagination,
  Select,
  Table,
} from '@futuretech/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { z } from 'zod';
import { apiGet, apiSend } from '../../lib/api-client';
import { METHOD_LABELS, RECEIVABLE_LABELS, vnd } from './format';

type Row = z.infer<typeof receivableListSchema>['items'][number];

/** D-065 (Q04). */
const REFUND_RULES = {
  NOT_STARTED: 'chưa học buổi nào: hoàn toàn bộ',
  BEFORE_HALF: 'chưa quá nửa khóa: hoàn phần chưa học, trừ 10% phí',
  PAST_HALF: 'đã học từ nửa khóa: không hoàn, có thể bảo lưu',
} as const;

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
    onSuccess: onClose,
    // Also after a failure: the receipt may have been written before the connection dropped.
    onSettled: () => {
      for (const key of ['receivables', 'contracts', 'contract', 'finance-report']) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
  const left = refund ? row.paid : row.amount - row.paid;
  const quote = useQuery({
    queryKey: ['refund-quote', row.id],
    queryFn: () => apiGet(`/receivables/${row.id}/refund-quote`, refundQuoteSchema),
    enabled: refund,
  });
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
        {refund && quote.data && (
          <p className="text-sm" role="note">
            Theo chính sách hoàn phí, cả hợp đồng được hoàn{' '}
            <strong>{vnd(quote.data.amount)}</strong> ({REFUND_RULES[quote.data.rule]}; đã học{' '}
            {quote.data.sessionsUsed}/{quote.data.sessionsBought} buổi, đã thu{' '}
            {vnd(quote.data.paid)}).
          </p>
        )}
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

function MoneyTable({
  title,
  rows,
}: {
  title: string;
  rows: z.infer<typeof financeReportSchema>['byBranch'];
}) {
  return (
    <div>
      <h2 className="mb-1 font-medium">{title}</h2>
      <Table
        label={title}
        headers={['Tên', 'Đã ký', 'Đã thu', 'Hoàn phí', 'Còn phải thu', 'Quá hạn']}
      >
        {rows.map((r) => (
          <tr key={r.id}>
            <td>{r.name}</td>
            <td>{vnd(r.contracted)}</td>
            <td>{vnd(r.collected)}</td>
            <td>{vnd(r.refunded)}</td>
            <td>{vnd(r.outstanding)}</td>
            <td>{vnd(r.overdue)}</td>
          </tr>
        ))}
      </Table>
    </div>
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
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = `?page=${page}${status ? `&status=${status}` : ''}${
    search ? `&search=${encodeURIComponent(search)}` : ''
  }`;
  const list = useQuery({
    queryKey: ['receivables', status, search, page],
    placeholderData: keepPreviousData,
    queryFn: () => apiGet(`/receivables${q}`, receivableListSchema),
  });
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const range = new URLSearchParams({ ...(from && { from }), ...(to && { to }) }).toString();
  const totals = useQuery({
    queryKey: ['finance-report', range],
    queryFn: () => apiGet(`/reports/finance${range ? `?${range}` : ''}`, financeReportSchema),
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Từ ngày">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Đến ngày">
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        {totals.data && (
          <p className="text-sm text-muted-foreground">
            Kỳ báo cáo: {totals.data.period.from} đến {totals.data.period.to}
          </p>
        )}
      </div>
      {totals.isError && (
        <ErrorState description={totals.error.message} onRetry={() => void totals.refetch()} />
      )}
      {totals.data && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ['Đã ký trong kỳ', totals.data.totals.contracted],
              ['Đã thu ròng trong kỳ', totals.data.totals.collected - totals.data.totals.refunded],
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
      {totals.data && (
        <Card>
          {totals.data.byBranch.length === 0 ? (
            <EmptyState
              title="Chưa có giao dịch trong kỳ"
              description="Chọn khoảng ngày khác để xem doanh thu."
            />
          ) : (
            <div className="space-y-4">
              <MoneyTable title="Theo cơ sở" rows={totals.data.byBranch} />
              <MoneyTable title="Theo khóa học" rows={totals.data.byCourse} />
            </div>
          )}
        </Card>
      )}
      <Card>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <Field label="Lọc theo trạng thái">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              {Object.entries(RECEIVABLE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          <div className="w-full sm:w-72">
            <Field label="Tìm công nợ">
              <Input
                type="search"
                value={search}
                maxLength={100}
                placeholder="Tên học viên hoặc số HĐ"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </Field>
          </div>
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
        {list.data && list.data.total > 0 && <Pagination {...list.data} onPage={setPage} />}
      </Card>
      {action && (
        <MoneyDialog row={action.row} refund={action.refund} onClose={() => setAction(undefined)} />
      )}
    </div>
  );
}
