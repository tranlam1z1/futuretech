'use client';

import { useT } from './locale';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function JobForm() {
  const t = useT();
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', '/public/job-applications', body, anything),
  });
  if (send.isSuccess)
    return (
      <p role="status">
        {t('Đã nhận hồ sơ ứng tuyển. Cảm ơn bạn.', 'Application received. Thank you.')}
      </p>
    );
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
      <h2 className="text-lg font-semibold">{t('Nộp hồ sơ ứng tuyển', 'Apply for a job')}</h2>
      <FormError message={send.error?.message} />
      <Field label={t('Họ tên', 'Full name')}>
        <Input name="name" required minLength={2} maxLength={100} autoComplete="name" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" required maxLength={200} autoComplete="email" />
      </Field>
      <Field label={t('Điện thoại', 'Phone')}>
        <Input name="phone" type="tel" maxLength={30} autoComplete="tel" />
      </Field>
      <Field label={t('Vị trí ứng tuyển', 'Position')}>
        <Input name="position" required minLength={2} maxLength={150} />
      </Field>
      <Field label={t('Giới thiệu ngắn', 'About you')}>
        <textarea
          name="message"
          required
          minLength={10}
          maxLength={3000}
          rows={5}
          className="w-full rounded-md border border-border bg-surface p-2 text-sm"
        />
      </Field>
      <Field label={t('Liên kết CV (https, không bắt buộc)', 'CV link (https, optional)')}>
        <Input name="cvUrl" type="url" maxLength={500} />
      </Field>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="consent" required />{' '}
        {t(
          'Tôi đồng ý để trung tâm lưu hồ sơ này cho việc tuyển dụng',
          'I agree that the centre keeps this application for recruitment',
        )}
      </label>
      <Button type="submit" disabled={send.isPending}>
        {t('Gửi hồ sơ', 'Send application')}
      </Button>
    </form>
  );
}
