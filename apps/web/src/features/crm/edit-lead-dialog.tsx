'use client';

import { type LeadDetail, leadDetailSchema } from '@futuretech/contracts';
import { Button, Dialog, Field, FormError, Input } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { ApiRequestError, apiSend } from '../../lib/api-client';

export function EditLeadDialog({
  lead,
  onClose,
  onSaved,
}: {
  lead: LeadDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('PATCH', `/leads/${lead.id}`, { ...body, version: lead.version }, leadDetailSchema),
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });
  const duplicate = save.error instanceof ApiRequestError && save.error.code === 'DUPLICATE_LEAD';
  return (
    <Dialog title={`Sửa lead ${lead.code}`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(Object.fromEntries(new FormData(event.currentTarget)));
        }}
      >
        <FormError message={save.error?.message} />
        {duplicate && (
          <Button
            variant="outline"
            onClick={() => save.mutate({ ...save.variables, allowDuplicate: true })}
          >
            Vẫn giữ số điện thoại hoặc email này
          </Button>
        )}
        <Field label="Họ tên phụ huynh">
          <Input name="parentName" required maxLength={100} defaultValue={lead.parentName} />
        </Field>
        <Field label="Số điện thoại">
          <Input name="phone" type="tel" maxLength={20} defaultValue={lead.phone ?? ''} />
        </Field>
        <Field label="Email">
          <Input name="email" type="email" maxLength={254} defaultValue={lead.email ?? ''} />
        </Field>
        <Field label="Tên con">
          <Input name="childName" maxLength={100} defaultValue={lead.childName ?? ''} />
        </Field>
        <Field label="Ngày sinh của con">
          <Input name="childBirthDate" type="date" defaultValue={lead.childBirthDate ?? ''} />
        </Field>
        <Field label="Chương trình quan tâm">
          <Input name="program" maxLength={150} defaultValue={lead.program ?? ''} />
        </Field>
        <Field label="Ghi chú">
          <Input name="note" maxLength={1000} defaultValue={lead.note ?? ''} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
