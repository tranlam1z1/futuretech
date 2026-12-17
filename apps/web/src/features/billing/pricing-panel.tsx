'use client';

import {
  branchPageSchema,
  discountListSchema,
  discountSchema,
  feeCoursesSchema,
  feePlanListSchema,
  feePlanSchema,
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
import { apiGet, apiSend, apiGetAll } from '../../lib/api-client';
import { vnd } from './format';

type Plan = z.infer<typeof feePlanSchema>;
type Discount = z.infer<typeof discountSchema>;
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const KINDS = {
  PROMO: 'Mã giảm giá',
  SIBLING: 'Anh chị em',
  EARLY: 'Đóng sớm',
  OTHER: 'Khác',
} as const;

function PlanDialog({
  plan,
  canAll,
  onClose,
}: {
  plan?: Plan;
  canAll: boolean;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const courses = useQuery({
    queryKey: ['fee-courses'],
    queryFn: () => apiGet('/fee-courses', feeCoursesSchema),
  });
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGetAll('/branches', branchPageSchema),
  });
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const body = {
        branchId: text(form, 'branchId') || null,
        courseId: text(form, 'courseId'),
        name: text(form, 'name'),
        unit: text(form, 'unit'),
        amount: Number(text(form, 'amount')),
        validFrom: text(form, 'validFrom'),
        validTo: text(form, 'validTo') || null,
        active: form.get('active') === 'on',
      };
      return plan
        ? apiSend('PUT', `/fee-plans/${plan.id}`, { ...body, version: plan.version }, feePlanSchema)
        : apiSend('POST', '/fee-plans', body, feePlanSchema);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['fee-plans'] });
      onClose();
    },
  });
  return (
    <Dialog title={plan ? 'Sửa gói học phí' : 'Thêm gói học phí'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Khóa học">
          <Select name="courseId" required defaultValue={plan?.courseId ?? ''}>
            <option value="" disabled>
              Chọn khóa học
            </option>
            {(courses.data?.items ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Áp dụng cho">
          <Select name="branchId" defaultValue={plan?.branchId ?? (canAll ? '' : undefined)}>
            {canAll && <option value="">Mọi cơ sở</option>}
            {(branches.data?.items ?? [])
              .filter((b) => b.active)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Tên gói">
          <Input name="name" required maxLength={100} defaultValue={plan?.name} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tính theo">
            <Select name="unit" defaultValue={plan?.unit ?? 'COURSE'}>
              <option value="COURSE">Trọn khóa</option>
              <option value="SESSION">Mỗi buổi</option>
            </Select>
          </Field>
          <Field label="Số tiền (đồng)">
            <Input
              name="amount"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={plan?.amount}
            />
          </Field>
          <Field label="Hiệu lực từ">
            <Input name="validFrom" type="date" required defaultValue={plan?.validFrom} />
          </Field>
          <Field label="Hiệu lực đến">
            <Input name="validTo" type="date" defaultValue={plan?.validTo ?? ''} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input name="active" type="checkbox" defaultChecked={plan?.active ?? true} /> Đang áp dụng
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu gói
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DiscountDialog({ discount, onClose }: { discount?: Discount; onClose: () => void }) {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: (form: FormData) => {
      const body = {
        code: text(form, 'code'),
        name: text(form, 'name'),
        kind: text(form, 'kind'),
        type: text(form, 'type'),
        value: Number(text(form, 'value')),
        validFrom: text(form, 'validFrom'),
        validTo: text(form, 'validTo') || null,
        active: form.get('active') === 'on',
      };
      return discount
        ? apiSend(
            'PUT',
            `/discounts/${discount.id}`,
            { ...body, version: discount.version },
            discountSchema,
          )
        : apiSend('POST', '/discounts', body, discountSchema);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['discounts'] });
      onClose();
    },
  });
  return (
    <Dialog title={discount ? 'Sửa ưu đãi' : 'Thêm ưu đãi'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(new FormData(e.currentTarget));
        }}
      >
        <FormError message={save.error?.message} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mã">
            <Input name="code" required maxLength={40} defaultValue={discount?.code} />
          </Field>
          <Field label="Tên ưu đãi">
            <Input name="name" required maxLength={100} defaultValue={discount?.name} />
          </Field>
          <Field label="Loại ưu đãi">
            <Select name="kind" defaultValue={discount?.kind ?? 'PROMO'}>
              {Object.entries(KINDS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cách giảm">
            <Select name="type" defaultValue={discount?.type ?? 'PERCENT'}>
              <option value="PERCENT">Phần trăm</option>
              <option value="FIXED">Số tiền cố định</option>
            </Select>
          </Field>
          <Field label="Giá trị" hint="Phần trăm 0–100, hoặc số đồng">
            <Input
              name="value"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={discount?.value}
            />
          </Field>
          <Field label="Hiệu lực từ">
            <Input name="validFrom" type="date" required defaultValue={discount?.validFrom} />
          </Field>
          <Field label="Hiệu lực đến">
            <Input name="validTo" type="date" defaultValue={discount?.validTo ?? ''} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input name="active" type="checkbox" defaultChecked={discount?.active ?? true} /> Đang áp
          dụng
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu ưu đãi
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Prices and discounts. Discounts are applied by hand when a contract is written. */
export function PricingPanel({ canAll, canManage }: { canAll: boolean; canManage: boolean }) {
  const [plan, setPlan] = useState<Plan | 'new'>();
  const [discount, setDiscount] = useState<Discount | 'new'>();
  const plans = useQuery({
    queryKey: ['fee-plans'],
    queryFn: () => apiGet('/fee-plans', feePlanListSchema),
  });
  const discounts = useQuery({
    queryKey: ['discounts'],
    queryFn: () => apiGet('/discounts', discountListSchema),
  });
  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-medium">Bảng giá</h2>
          {canManage && <Button onClick={() => setPlan('new')}>Thêm gói</Button>}
        </div>
        {plans.isPending && <LoadingState />}
        {plans.isError && (
          <ErrorState description={plans.error.message} onRetry={() => void plans.refetch()} />
        )}
        {plans.data?.items.length === 0 && (
          <EmptyState title="Chưa có bảng giá" description="Thêm gói học phí cho từng khóa." />
        )}
        {plans.data && plans.data.items.length > 0 && (
          <Table
            label="Bảng giá"
            headers={['Khóa', 'Gói', 'Giá', 'Tính theo', 'Hiệu lực', 'Trạng thái', '']}
          >
            {plans.data.items.map((p) => (
              <tr key={p.id}>
                <td>{p.courseName}</td>
                <td>{p.name}</td>
                <td>{vnd(p.amount)}</td>
                <td>{p.unit === 'COURSE' ? 'Trọn khóa' : 'Mỗi buổi'}</td>
                <td>
                  {p.validFrom} → {p.validTo ?? 'không hạn'}
                </td>
                <td>{p.active ? 'Đang áp dụng' : 'Tạm ngừng'}</td>
                <td>
                  {/* A price for every branch is edited only by someone with that reach. */}
                  {canManage && (canAll || p.branchId !== null) && (
                    <Button variant="outline" onClick={() => setPlan(p)}>
                      Sửa
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-medium">Ưu đãi</h2>
          {canAll && <Button onClick={() => setDiscount('new')}>Thêm ưu đãi</Button>}
        </div>
        {discounts.isPending && <LoadingState />}
        {discounts.isError && (
          <ErrorState
            description={discounts.error.message}
            onRetry={() => void discounts.refetch()}
          />
        )}
        {discounts.data?.items.length === 0 && (
          <EmptyState
            title="Chưa có ưu đãi"
            description="Ưu đãi do người có quyền toàn hệ thống tạo."
          />
        )}
        {discounts.data && discounts.data.items.length > 0 && (
          <Table
            label="Ưu đãi"
            headers={['Mã', 'Tên', 'Loại', 'Giá trị', 'Hiệu lực', 'Trạng thái', '']}
          >
            {discounts.data.items.map((d) => (
              <tr key={d.id}>
                <td>{d.code}</td>
                <td>{d.name}</td>
                <td>{KINDS[d.kind]}</td>
                <td>{d.type === 'PERCENT' ? `${d.value}%` : vnd(d.value)}</td>
                <td>
                  {d.validFrom} → {d.validTo ?? 'không hạn'}
                </td>
                <td>{d.active ? 'Đang áp dụng' : 'Tạm ngừng'}</td>
                <td>
                  {canAll && (
                    <Button variant="outline" onClick={() => setDiscount(d)}>
                      Sửa
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {plan && (
        <PlanDialog
          plan={plan === 'new' ? undefined : plan}
          canAll={canAll}
          onClose={() => setPlan(undefined)}
        />
      )}
      {discount && (
        <DiscountDialog
          discount={discount === 'new' ? undefined : discount}
          onClose={() => setDiscount(undefined)}
        />
      )}
    </div>
  );
}
