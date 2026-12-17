'use client';

import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function JobForm() {
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', '/public/job-applications', body, anything),
  });
  if (send.isSuccess) return <p role="status">Đã nhận hồ sơ ứng tuyển. Cảm ơn bạn.</p>;
  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name) ?? '').trim();
        send.mutate({
          name: text('name'),
          email: text('email'),
          phone: text('phone') || undefined,
          position: text('position'),
          message: text('message'),
          cvUrl: text('cvUrl') || undefined,
          consent: form.get('consent') === 'on',
          website: text('website'),
        });
      }}
    >
      <h2 className="text-lg font-semibold">Nộp hồ sơ ứng tuyển</h2>
      <FormError message={send.error?.message} />
      <Field label="Họ tên">
        <Input name="name" required minLength={2} maxLength={100} autoComplete="name" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" required maxLength={200} autoComplete="email" />
      </Field>
      <Field label="Điện thoại">
        <Input name="phone" type="tel" maxLength={30} autoComplete="tel" />
      </Field>
      <Field label="Vị trí ứng tuyển">
        <Input name="position" required minLength={2} maxLength={150} />
      </Field>
      <Field label="Giới thiệu ngắn">
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={3000}
          rows={5}
          className="w-full rounded-md border border-border bg-surface p-2 text-sm"
        />
      </Field>
      <Field label="Liên kết CV (https, không bắt buộc)">
        <Input name="cvUrl" type="url" maxLength={500} />
      </Field>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="consent" required /> Tôi đồng ý để trung tâm lưu hồ sơ này cho
        việc tuyển dụng
      </label>
      <Button type="submit" disabled={send.isPending}>
        Gửi hồ sơ
      </Button>
    </form>
  );
}
