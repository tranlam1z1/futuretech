'use client';

import {
  billingContractListSchema,
  billingContractSchema,
  classDetailSchema,
  classPageSchema,
  discountListSchema,
  discountHintsSchema,
  feePlanListSchema,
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
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { RecordFiles } from '../operations/record-files';
import { METHOD_LABELS, RECEIVABLE_LABELS, STATUS_LABELS, vnd } from './format';

const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
/** Same day n months later, or that month's last day when it is shorter. */
const addMonths = (iso: string, n: number) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0));
  last.setUTCDate(Math.min(d, last.getUTCDate()));
  return last.toISOString().slice(0, 10);
};

/** Equal instalments a month apart; the first absorbs the rounding so the sum is exact. */
export function evenSchedule(total: number, parts: number, first: string) {
  if (total === 0 || !first) return [];
  const each = Math.floor(total / parts);
  return Array.from({ length: parts }, (_, n) => ({
    dueDate: addMonths(first, n),
    amount: n === 0 ? total - each * (parts - 1) : each,
  }));
}

function NewContract({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [classId, setClassId] = useState('');
  const [planId, setPlanId] = useState('');
  const classes = useQuery({
    queryKey: ['classes', 'pick'],
    queryFn: () => apiGetAll('/classes', classPageSchema),
  });
  const detail = useQuery({
    queryKey: ['class', classId],
    queryFn: () => apiGet(`/classes/${classId}`, classDetailSchema),
    enabled: classId !== '',
  });
  const courseId = detail.data?.courseId;
  const plans = useQuery({
    queryKey: ['fee-plans', courseId],
    queryFn: () => apiGet(`/fee-plans?courseId=${courseId}`, feePlanListSchema),
    enabled: Boolean(courseId),
  });
  const discounts = useQuery({
    queryKey: ['discounts'],
    queryFn: () => apiGet('/discounts', discountListSchema),
  });
  const plan = plans.data?.items.find((p) => p.id === planId);
  const [enrollmentId, setEnrollmentId] = useState('');
  const hints = useQuery({
    queryKey: ['discount-hints', enrollmentId],
    queryFn: () => apiGet(`/discount-hints/${enrollmentId}`, discountHintsSchema),
    enabled: enrollmentId !== '',
  });
  const create = useMutation({
    mutationFn: (form: FormData) =>
      apiSend(
        'POST',
        '/contracts',
        {
          enrollmentId: String(form.get('enrollmentId')),
          feePlanId: planId,
          quantity: plan?.unit === 'SESSION' ? Number(form.get('quantity')) : 1,
          discountId: String(form.get('discountId') ?? '') || null,
        },
        billingContractSchema,
      ),
    onSuccess: (c) => onCreated(c.id),
  });
  const enrollments = (detail.data?.enrollments ?? []).filter(
    (e) => e.status !== 'DROPPED' && e.status !== 'TRANSFERRED',
  );
  const open = (plans.data?.items ?? []).filter((p) => p.active);
  return (
    <Dialog title="Lập hợp đồng" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(new FormData(e.currentTarget));
        }}
      >
        <FormError message={create.error?.message} />
        <Field label="Lớp">
          <Select
            value={classId}
            required
            onChange={(e) => {
              setClassId(e.target.value);
              setPlanId('');
              setEnrollmentId('');
            }}
          >
            <option value="" disabled>
              Chọn lớp
            </option>
            {(classes.data?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Học viên"
          hint={hints.data?.items.map((h) => `Gợi ý ưu đãi: ${h.name} (${h.reason})`).join('; ')}
        >
          <Select
            name="enrollmentId"
            required
            value={enrollmentId}
            onChange={(e) => setEnrollmentId(e.target.value)}
          >
            <option value="" disabled>
              Chọn học viên
            </option>
            {enrollments.map((e) => (
              <option key={e.id} value={e.id}>
                {e.studentName} ({e.studentCode})
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Gói học phí"
          hint={classId && open.length === 0 ? 'Khóa này chưa có gói đang áp dụng' : undefined}
        >
          <Select value={planId} required onChange={(e) => setPlanId(e.target.value)}>
            <option value="" disabled>
              Chọn gói
            </option>
            {open.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} – {vnd(p.amount)}
                {p.unit === 'SESSION' ? '/buổi' : ''}
              </option>
            ))}
          </Select>
        </Field>
        {plan?.unit === 'SESSION' && (
          <Field label="Số buổi">
            <Input
              name="quantity"
              type="number"
              min={1}
              max={500}
              step={1}
              defaultValue={12}
              required
            />
          </Field>
        )}
        <Field label="Ưu đãi" hint="Chọn tay; hệ thống không tự áp ưu đãi">
          <Select name="discountId" defaultValue="">
            <option value="">Không áp ưu đãi</option>
            {(discounts.data?.items ?? [])
              .filter((d) => d.active)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} – {d.name}
                </option>
              ))}
          </Select>
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Tạo hợp đồng nháp
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ContractDetail({
  id,
  canManage,
  onClose,
}: {
  id: string;
  canManage: boolean;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const contract = useQuery({
    queryKey: ['contract', id],
    queryFn: () => apiGet(`/contracts/${id}`, billingContractSchema),
  });
  const [parts, setParts] = useState(1);
  const [first, setFirst] = useState(today());
  const [rows, setRows] = useState<{ dueDate: string; amount: number }[] | null>(null);
  const [signer, setSigner] = useState('');
  const [reason, setReason] = useState('');
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['contract', id] });
    void client.invalidateQueries({ queryKey: ['contracts'] });
    void client.invalidateQueries({ queryKey: ['receivables'] });
  };
  const confirm = useMutation({
    mutationFn: (c: { version: number; total: number }) =>
      apiSend(
        'POST',
        `/contracts/${id}/confirm`,
        {
          version: c.version,
          signerName: signer || undefined,
          schedule: rows ?? evenSchedule(c.total, parts, first),
        },
        billingContractSchema,
      ),
    onSuccess: refresh,
  });
  const cancel = useMutation({
    mutationFn: (version: number) =>
      apiSend('POST', `/contracts/${id}/cancel`, { version, reason }, billingContractSchema),
    onSuccess: refresh,
  });
  const c = contract.data;
  const schedule = c ? (rows ?? evenSchedule(c.total, parts, first)) : [];
  return (
    <Dialog title={c ? `Hợp đồng ${c.number}` : 'Hợp đồng'} onClose={onClose}>
      {contract.isPending && <LoadingState />}
      {contract.isError && (
        <ErrorState description={contract.error.message} onRetry={() => void contract.refetch()} />
      )}
      {c && (
        <div className="space-y-3 text-sm">
          <p>
            <span className="font-medium">{c.studentName}</span> · {c.className} ·{' '}
            {STATUS_LABELS[c.status]}
          </p>
          <dl className="grid grid-cols-2 gap-1">
            <dt>Gói</dt>
            <dd>
              {c.planName} ({vnd(c.unitAmount)} × {c.quantity})
            </dd>
            <dt>Tổng gốc</dt>
            <dd>{vnd(c.listAmount)}</dd>
            <dt>Ưu đãi {c.discountName ? `(${c.discountName})` : ''}</dt>
            <dd>−{vnd(c.discountAmount)}</dd>
            <dt className="font-medium">Phải thu</dt>
            <dd className="font-medium">{vnd(c.total)}</dd>
            {c.signerName && (
              <>
                <dt>Người ký</dt>
                <dd>{c.signerName}</dd>
              </>
            )}
            {c.cancelReason && (
              <>
                <dt>Lý do hủy</dt>
                <dd>{c.cancelReason}</dd>
              </>
            )}
          </dl>
          {c.receivables.length > 0 && (
            <Table label="Các đợt thu" headers={['Đợt', 'Hạn', 'Phải thu', 'Đã thu', 'Trạng thái']}>
              {c.receivables.map((r) => (
                <tr key={r.id}>
                  <td>{r.seq}</td>
                  <td>{r.dueDate}</td>
                  <td>{vnd(r.amount)}</td>
                  <td>{vnd(r.paid)}</td>
                  <td>{RECEIVABLE_LABELS[r.status]}</td>
                </tr>
              ))}
            </Table>
          )}
          {c.receivables.some((r) => r.payments.length > 0) && (
            <Table
              label="Phiếu thu"
              headers={['Số phiếu', 'Loại', 'Số tiền', 'Hình thức', 'Ghi chú']}
            >
              {c.receivables.flatMap((r) =>
                r.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.number}</td>
                    <td>{p.kind === 'PAYMENT' ? 'Thu' : 'Hoàn'}</td>
                    <td>{vnd(p.amount)}</td>
                    <td>{METHOD_LABELS[p.method]}</td>
                    <td>{p.reason ?? p.reference ?? ''}</td>
                  </tr>
                )),
              )}
            </Table>
          )}
          <details>
            <summary className="min-h-11 cursor-pointer font-medium">Tệp hợp đồng</summary>
            <RecordFiles owner="CONTRACT" ownerId={c.id} canWrite={canManage} />
          </details>
          {c.receivables
            .flatMap((r) => r.payments)
            .map((p) => (
              <details key={p.id}>
                <summary className="min-h-11 cursor-pointer">Biên nhận phiếu {p.number}</summary>
                <RecordFiles owner="PAYMENT" ownerId={p.id} canWrite={canManage} />
              </details>
            ))}
          <FormError message={confirm.error?.message ?? cancel.error?.message} />
          {canManage && c.status === 'DRAFT' && (
            <div className="space-y-3 rounded-md border border-border p-3">
              <p className="font-medium">Xác nhận và chia đợt thu</p>
              {c.total > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Số đợt">
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      value={parts}
                      onChange={(e) => {
                        setParts(Math.min(12, Math.max(1, Number(e.target.value) || 1)));
                        setRows(null);
                      }}
                    />
                  </Field>
                  <Field label="Hạn đợt đầu">
                    <Input
                      type="date"
                      value={first}
                      onChange={(e) => {
                        setFirst(e.target.value);
                        setRows(null);
                      }}
                    />
                  </Field>
                </div>
              )}
              {schedule.map((row, n) => (
                <div key={n} className="grid gap-3 sm:grid-cols-2">
                  <Field label={`Đợt ${n + 1}: hạn`}>
                    <Input
                      type="date"
                      value={row.dueDate}
                      onChange={(e) =>
                        setRows(
                          schedule.map((r, i) => (i === n ? { ...r, dueDate: e.target.value } : r)),
                        )
                      }
                    />
                  </Field>
                  <Field label={`Đợt ${n + 1}: số tiền (đồng)`}>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={row.amount}
                      onChange={(e) =>
                        setRows(
                          schedule.map((r, i) =>
                            i === n ? { ...r, amount: Number(e.target.value) } : r,
                          ),
                        )
                      }
                    />
                  </Field>
                </div>
              ))}
              <Field label="Người ký (phụ huynh)">
                <Input value={signer} maxLength={100} onChange={(e) => setSigner(e.target.value)} />
              </Field>
              <Button disabled={confirm.isPending} onClick={() => confirm.mutate(c)}>
                Xác nhận hợp đồng
              </Button>
            </div>
          )}
          {canManage && c.status !== 'CANCELLED' && (
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Lý do hủy hợp đồng">
                <Input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
              </Field>
              <Button
                variant="outline"
                disabled={reason.trim().length < 3 || cancel.isPending}
                onClick={() => cancel.mutate(c.version)}
              >
                Hủy hợp đồng
              </Button>
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

export function ContractsPanel({ canManage }: { canManage: boolean }) {
  const client = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = `?page=${page}${search ? `&search=${encodeURIComponent(search)}` : ''}`;
  const list = useQuery({
    queryKey: ['contracts', search, page],
    queryFn: () => apiGet(`/contracts${q}`, billingContractListSchema),
    placeholderData: keepPreviousData,
  });
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Hợp đồng gắn một ghi danh. Công nợ không khóa quyền học của học viên.{' '}
          <Link href="/staff/receivables" className="text-primary underline">
            Xem công nợ
          </Link>
        </p>
        {canManage && <Button onClick={() => setCreating(true)}>Lập hợp đồng</Button>}
      </div>
      <div className="mb-2 w-full sm:w-72">
        <Field label="Tìm hợp đồng">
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
      {list.isPending && <LoadingState />}
      {list.isError && (
        <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />
      )}
      {list.data?.total === 0 && search && <EmptyState title="Không tìm thấy hợp đồng phù hợp" />}
      {list.data?.items.length === 0 && !search && (
        <EmptyState
          title="Chưa có hợp đồng"
          description="Lập hợp đồng cho một học viên đã ghi danh."
        />
      )}
      {list.data && list.data.items.length > 0 && (
        <Table
          label="Hợp đồng"
          headers={['Số', 'Học viên', 'Lớp', 'Gói', 'Phải thu', 'Trạng thái', '']}
        >
          {list.data.items.map((c) => (
            <tr key={c.id}>
              <td>{c.number}</td>
              <td>{c.studentName}</td>
              <td>{c.className}</td>
              <td>{c.planName}</td>
              <td>{vnd(c.total)}</td>
              <td>{STATUS_LABELS[c.status]}</td>
              <td>
                <Button variant="outline" onClick={() => setOpenId(c.id)}>
                  Mở
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {list.data && list.data.total > 0 && <Pagination {...list.data} onPage={setPage} />}
      {creating && (
        <NewContract
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setOpenId(id);
            setPage(1);
            void client.invalidateQueries({ queryKey: ['contracts'] });
          }}
        />
      )}
      {openId && (
        <ContractDetail id={openId} canManage={canManage} onClose={() => setOpenId(undefined)} />
      )}
    </Card>
  );
}
