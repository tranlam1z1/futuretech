'use client';

import { branchPageSchema } from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiRequestError, apiGet, apiSend } from '../../lib/api-client';
import { MANUAL_SOURCES, SOURCE_LABELS } from './labels';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

interface Known {
  id: string;
  code: string;
  parentName: string;
}

/** Records a lead by hand. A known phone or email is shown first; creating anyway is a choice. */
export function CreateLeadDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [known, setKnown] = useState<Known[]>([]);
  const [last, setLast] = useState<Record<string, unknown>>();
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
  });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiSend('POST', '/leads', body, anything),
    onSuccess: () => {
      onSaved();
      onClose();
    },
    onError: (error) => {
      if (error instanceof ApiRequestError && error.code === 'DUPLICATE_LEAD') {
        setKnown(error.details as Known[]);
      }
    },
  });
  return (
    <Dialog title="Thêm lead" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const body = {
            branchId: text(form, 'branchId'),
            source: text(form, 'source'),
            parentName: text(form, 'parentName'),
            phone: text(form, 'phone'),
            email: text(form, 'email'),
            childName: text(form, 'childName'),
            childBirthDate: text(form, 'childBirthDate'),
            program: text(form, 'program'),
            note: text(form, 'note'),
          };
          setLast(body);
          setKnown([]);
          save.mutate(body);
        }}
      >
        <FormError message={known.length === 0 ? save.error?.message : undefined} />
        {known.length > 0 && (
          <div role="alert" className="rounded-md border border-destructive p-3 text-sm">
            <p className="font-medium">Đã có hồ sơ cùng số điện thoại hoặc email:</p>
            <ul className="mt-1 list-disc pl-5">
              {known.map((k) => (
                <li key={k.id}>
                  {k.code} · {k.parentName}
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              className="mt-2"
              disabled={save.isPending}
              onClick={() => last && save.mutate({ ...last, allowDuplicate: true })}
            >
              Vẫn tạo lead mới
            </Button>
          </div>
        )}
        <Field label="Cơ sở">
          <Select name="branchId" required defaultValue="">
            <option value="" disabled>
              Chọn cơ sở
            </option>
            {(branches.data?.items ?? [])
              .filter((b) => b.active)
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Kênh">
          <Select name="source" defaultValue="MANUAL">
            {MANUAL_SOURCES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Họ tên phụ huynh">
          <Input name="parentName" required maxLength={100} />
        </Field>
        <Field label="Số điện thoại">
          <Input name="phone" type="tel" maxLength={20} />
        </Field>
        <Field label="Email" hint="Cần ít nhất số điện thoại hoặc email">
          <Input name="email" type="email" maxLength={254} />
        </Field>
        <Field label="Tên con">
          <Input name="childName" maxLength={100} />
        </Field>
        <Field label="Ngày sinh con">
          <Input name="childBirthDate" type="date" />
        </Field>
        <Field label="Chương trình quan tâm">
          <Input name="program" maxLength={150} />
        </Field>
        <Field label="Ghi chú">
          <Input name="note" maxLength={1000} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Tạo lead
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
