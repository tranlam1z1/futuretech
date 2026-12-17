'use client';

import { useT } from './locale';
import { Button, FormError, Input } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

export function SubscribeForm() {
  const t = useT();
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', '/public/subscribers', body, anything),
  });
  if (send.isSuccess)
    return (
      <p role="status">
        {t('Đã ghi nhận đăng ký nhận bản tin.', 'You are on the newsletter list.')}
      </p>
    );
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        send.mutate({
          email: String(form.get('email')).trim(),
          consent: form.get('consent') === 'on',
          website: String(form.get('website') ?? ''),
        });
      }}
    >
      <FormError message={send.error?.message} />
      <label className="flex flex-col gap-1">
        {t('Email nhận bản tin', 'Newsletter email')}
        <Input name="email" type="email" required maxLength={200} className="max-w-xs" />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="consent" required />{' '}
        {t('Tôi đồng ý nhận thông tin qua email', 'I agree to receive news by email')}
      </label>
      <Button type="submit" disabled={send.isPending}>
        {t('Đăng ký', 'Subscribe')}
      </Button>
    </form>
  );
}
