'use client';

import {
  kpiReportSchema,
  type ReconcileResult,
  reconcileResultSchema,
  segmentsSchema,
  workflowListSchema,
} from '@futuretech/contracts';
import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { today } from '../../lib/time';
import { useStageLabels } from './stage-labels';
import { cardClass, formText, Loaded, textareaClass } from '../operations/common';

const number = (value: number) => value.toLocaleString('vi-VN');
const METRIC = {
  NEW_LEADS: 'Lead mới',
  ENROLLMENTS: 'Ghi danh',
  REVENUE: 'Doanh thu (đ)',
} as const;
const RULE_STAGES = ['NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIALED', 'REGISTERED'] as const;

export function KpiSection({ canSet }: { canSet: boolean }) {
  const client = useQueryClient();
  const [month, setMonth] = useState(today().slice(0, 7));
  const report = useQuery({
    queryKey: ['kpi', month],
    queryFn: () => apiGet(`/kpi?month=${month}`, kpiReportSchema),
  });
  const save = useMutation({
    mutationFn: (body: object) => apiSend('PUT', '/kpi', body, kpiReportSchema),
    onSuccess: (data) => client.setQueryData(['kpi', month], data),
  });
  return (
    <section className="space-y-3" aria-label="KPI theo cơ sở">
      <h2 className="text-lg font-semibold">KPI theo cơ sở</h2>
      <Field label="Tháng">
        <Input type="month" value={month} onChange={(e) => setMonth(e.target.value || month)} />
      </Field>
      <FormError message={save.error?.message} />
      <Loaded query={report}>
        {({ items }) => (
          <ul className="space-y-2">
            {items.map((row) => (
              <li
                key={`${row.branchId}-${row.metric}`}
                className={`${cardClass} flex flex-wrap items-center gap-3`}
              >
                <span className="font-medium">{row.branchName}</span>
                <span>
                  {METRIC[row.metric]}: {number(row.actual)}
                  {row.target !== null &&
                    ` / ${number(row.target)}${row.target > 0 ? ` (${Math.round((row.actual / row.target) * 100)}%)` : ''}`}
                </span>
                {canSet && (
                  <form
                    className="ml-auto flex gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const target = formText(new FormData(event.currentTarget), 'target');
                      save.mutate({
                        branchId: row.branchId,
                        month,
                        metric: row.metric,
                        target: Number(target),
                      });
                    }}
                  >
                    <Input
                      name="target"
                      type="number"
                      min={0}
                      required
                      defaultValue={row.target ?? ''}
                      aria-label={`Chỉ tiêu ${METRIC[row.metric]} ${row.branchName}`}
                    />
                    <Button type="submit" variant="outline" disabled={save.isPending}>
                      Đặt chỉ tiêu
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <Button variant="outline" onClick={() => window.print()}>
        In hoặc lưu PDF
      </Button>
    </section>
  );
}

export function SegmentsSection() {
  const segments = useQuery({
    queryKey: ['lead-segments'],
    queryFn: () => apiGet('/lead-segments', segmentsSchema),
  });
  return (
    <section className="space-y-3" aria-label="Phân khúc lead">
      <h2 className="text-lg font-semibold">Phân khúc lead đang mở</h2>
      <Loaded query={segments}>
        {({ items }) => (
          <div className={cardClass}>
            {items.length === 0 && <p>Chưa có lead.</p>}
            {items.map((s) => (
              <p key={`${s.dimension}-${s.value}`}>
                {s.dimension} · {s.value}: {s.leads}
              </p>
            ))}
          </div>
        )}
      </Loaded>
    </section>
  );
}

export function WorkflowSection() {
  const stageLabels = useStageLabels();
  const client = useQueryClient();
  const rules = useQuery({
    queryKey: ['workflow-rules'],
    queryFn: () => apiGet('/workflow-rules', workflowListSchema),
  });
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: object }) =>
      apiSend(
        id ? 'PUT' : 'POST',
        id ? `/workflow-rules/${id}` : '/workflow-rules',
        body,
        workflowListSchema,
      ),
    onSuccess: (data) => client.setQueryData(['workflow-rules'], data),
  });
  return (
    <section className="space-y-3" aria-label="Tự động giao việc">
      <h2 className="text-lg font-semibold">Tự động giao việc</h2>
      <FormError message={save.error?.message} />
      <form
        className={`${cardClass} flex flex-wrap items-end gap-3`}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          save.mutate(
            {
              body: {
                stage: formText(data, 'stage'),
                afterDays: Number(formText(data, 'afterDays')),
                taskTitle: formText(data, 'taskTitle'),
              },
            },
            { onSuccess: () => form.reset() },
          );
        }}
      >
        <Field label="Lead đứng ở bước">
          <Select name="stage">
            {RULE_STAGES.map((s) => (
              <option key={s} value={s}>
                {stageLabels[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sau số ngày">
          <Input name="afterDays" type="number" min={1} max={90} required defaultValue={3} />
        </Field>
        <Field label="Giao việc">
          <Input name="taskTitle" required maxLength={200} />
        </Field>
        <Button type="submit" disabled={save.isPending}>
          Thêm quy tắc
        </Button>
      </form>
      <Loaded query={rules}>
        {({ items }) => (
          <ul className="space-y-2">
            {items.map(({ id, ...rule }) => (
              <li key={id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                <span>
                  {stageLabels[rule.stage]} quá {rule.afterDays} ngày: {rule.taskTitle}
                </span>
                <Button
                  variant="outline"
                  className="ml-auto"
                  onClick={() => save.mutate({ id, body: { ...rule, active: !rule.active } })}
                >
                  {rule.active ? 'Tắt' : 'Bật'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </section>
  );
}

const RESULT: Record<ReconcileResult['lines'][number]['result'], string> = {
  MATCHED: 'Khớp',
  AMOUNT_DIFFERS: 'Lệch số tiền',
  NOT_FOUND: 'Không có trong sổ',
  DUPLICATE: 'Trùng dòng',
};

/** Each line: reference, then the amount, separated by a comma, semicolon or tab. */
function parseStatement(text: string) {
  return text.split(/\r?\n/).flatMap((line) => {
    const parts = line.split(/[;,\t]/);
    const amount = Number((parts.pop() ?? '').replace(/[^\d-]/g, ''));
    const reference = parts.join(' ').trim();
    return reference && Number.isInteger(amount) && amount > 0 ? [{ reference, amount }] : [];
  });
}

export function ReconcileSection() {
  const run = useMutation({
    mutationFn: (lines: object[]) =>
      apiSend('POST', '/reconciliation', { lines }, reconcileResultSchema),
  });
  const [month, setMonth] = useState(today().slice(0, 7));
  return (
    <section className="space-y-3" aria-label="Đối soát chuyển khoản">
      <h2 className="text-lg font-semibold">Đối soát chuyển khoản và xuất phiếu thu</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Tháng xuất">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value || month)} />
        </Field>
        <a
          href={`/api/v1/payment-export?month=${month}`}
          className="inline-flex min-h-11 items-center text-primary underline"
        >
          Tải phiếu thu (CSV)
        </a>
        <a
          href={`/api/v1/payment-export.xlsx?month=${month}`}
          className="inline-flex min-h-11 items-center text-primary underline"
        >
          Tải bản Excel
        </a>
      </div>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          run.mutate(parseStatement(formText(new FormData(event.currentTarget), 'statement')));
        }}
      >
        <FormError message={run.error?.message} />
        <Field label="Sao kê: mỗi dòng gồm mã tham chiếu và số tiền">
          <textarea name="statement" required rows={6} className={textareaClass} />
        </Field>
        <Button type="submit" disabled={run.isPending}>
          Đối soát
        </Button>
      </form>
      {run.data && (
        <div className={cardClass}>
          {run.data.lines.map((l, index) => (
            <p key={index}>
              {l.reference} · {number(l.amount)} đ: {RESULT[l.result]}
              {l.receipt !== null && ` (phiếu ${l.receipt})`}
            </p>
          ))}
          <h3 className="mt-2 font-semibold">
            Có trong sổ, không có trong sao kê (90 ngày): {run.data.unmatched.length}
          </h3>
          {run.data.unmatched.slice(0, 100).map((p) => (
            <p key={p.receipt}>
              Phiếu {p.receipt} · {p.reference ?? 'không mã'} · {number(p.amount)} đ
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
