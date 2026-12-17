'use client';

import { certificateTemplateSchema } from '@futuretech/contracts';
import { Button, Card, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { useMe } from '../auth/use-me';

const FIELDS = [
  ['title', 'Tiêu đề chứng chỉ', 150],
  ['message', 'Lời chứng nhận thêm', 500],
  ['signerTitle', 'Chức danh người ký', 100],
  ['signerName', 'Họ tên người ký', 100],
] as const;

/** Wording printed on every certificate. Shown only to those who manage the programme. */
export function CertificateTemplateCard() {
  const me = useMe();
  const allowed = me.data?.permissions.includes('curriculum:manage') ?? false;
  const template = useQuery({
    queryKey: ['certificate-template'],
    queryFn: () => apiGet('/public/certificate-template', certificateTemplateSchema),
    enabled: allowed,
  });
  const save = useMutation({
    mutationFn: (body: Record<string, string>) =>
      apiSend('PUT', '/certificate-template', body, certificateTemplateSchema),
  });
  if (!allowed || !template.data) return null;
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">Mẫu chứng chỉ</h2>
      <p className="mb-3 text-sm text-muted-foreground">Để trống ô nào thì dùng lời mặc định.</p>
      <form
        className="max-w-xl space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          save.mutate(
            Object.fromEntries(FIELDS.map(([name]) => [name, String(form.get(name) ?? '')])),
          );
        }}
      >
        <FormError message={save.error?.message} />
        {FIELDS.map(([name, label, max]) => (
          <Field key={name} label={label}>
            <Input name={name} maxLength={max} defaultValue={template.data[name]} />
          </Field>
        ))}
        <Button type="submit" disabled={save.isPending}>
          Cập nhật mẫu chứng chỉ
        </Button>
        {save.isSuccess && (
          <p role="status" className="text-sm text-success">
            Đã lưu.
          </p>
        )}
      </form>
    </Card>
  );
}
