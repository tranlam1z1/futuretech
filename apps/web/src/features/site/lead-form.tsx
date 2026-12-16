'use client';

import { Button, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

function campaign() {
  const query = new URLSearchParams(window.location.search);
  const pick = (key: string) => query.get(`utm_${key}`)?.slice(0, 150) || undefined;
  return {
    source: pick('source'),
    medium: pick('medium'),
    campaign: pick('campaign'),
    content: pick('content'),
    term: pick('term'),
  };
}

/** The sign-up form of the website. It becomes a lead for the branch the family picked. */
export function LeadForm({ branches }: { branches: { code: string; name: string }[] }) {
  const send = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiSend('POST', '/public/leads', body, anything),
  });
  if (send.isSuccess) {
    return (
      <p role="status" className="rounded-md border border-border bg-surface p-4">
        Cảm ơn bạn. Trung tâm sẽ liên hệ trong thời gian sớm nhất.
      </p>
    );
  }
  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        send.mutate({
          branchCode: text(form, 'branchCode'),
          parentName: text(form, 'parentName'),
          phone: text(form, 'phone'),
          email: text(form, 'email'),
          childName: text(form, 'childName'),
          note: text(form, 'note'),
          consent: true,
          website: text(form, 'website'),
          utm: campaign(),
        });
      }}
    >
      <FormError message={send.error?.message} />
      <Field label="Cơ sở">
        <Select name="branchCode" required defaultValue={branches[0]?.code ?? ''}>
          {branches.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Họ tên phụ huynh">
        <Input name="parentName" required maxLength={100} autoComplete="name" />
      </Field>
      <Field label="Số điện thoại">
        <Input name="phone" type="tel" required maxLength={20} autoComplete="tel" />
      </Field>
      <Field label="Email">
        <Input name="email" type="email" maxLength={254} autoComplete="email" />
      </Field>
      <Field label="Tên con">
        <Input name="childName" maxLength={100} />
      </Field>
      <Field label="Bạn muốn hỏi điều gì?">
        <Input name="note" maxLength={1000} />
      </Field>
      {/* A trap for scripts: people never see it or fill it. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex min-h-11 items-start gap-2 text-sm">
        <input type="checkbox" name="consent" required className="mt-1" />
        <span>
          Tôi đồng ý để trung tâm liên hệ tư vấn qua số điện thoại hoặc email đã cung cấp.
        </span>
      </label>
      <Button type="submit" disabled={send.isPending}>
        Gửi đăng ký
      </Button>
    </form>
  );
}
