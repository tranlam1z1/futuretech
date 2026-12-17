'use client';

import { pageExtrasSchema } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded } from '../operations/common';

const toLocal = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : '';

export function PageExtras({ id, canPublish }: { id: string; canPublish: boolean }) {
  const client = useQueryClient();
  const key = ['cms-page-extras', id];
  const extras = useQuery({
    queryKey: key,
    queryFn: () => apiGet(`/cms/pages/${id}/extras`, pageExtrasSchema),
  });
  const write = useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT'; path: string; body: object }) =>
      apiSend(method, path, body, pageExtrasSchema),
    onSuccess: (data) => {
      client.setQueryData(key, data);
      void client.invalidateQueries({ queryKey: ['cms-page', id] });
    },
  });
  return (
    <section className="mt-6 space-y-3" aria-label="Chuyên mục, lịch đăng, lịch sử">
      <h2 className="text-lg font-semibold">Chuyên mục, lịch đăng, lịch sử</h2>
      <FormError message={write.error?.message} />
      <Loaded query={extras}>
        {(data) => (
          <>
            {canPublish && (
              <form
                key={JSON.stringify([data.category, data.tags, data.publishAt, data.showPrices])}
                className={`${cardClass} space-y-3`}
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const at = formText(form, 'publishAt');
                  write.mutate({
                    method: 'PUT',
                    path: `/cms/pages/${id}/extras`,
                    body: {
                      category: formText(form, 'category') || null,
                      tags: formText(form, 'tags')
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                      showPrices: form.get('showPrices') === 'on',
                      publishAt: at ? new Date(`${at}:00+07:00`).toISOString() : null,
                    },
                  });
                }}
              >
                <Field label="Chuyên mục">
                  <Input name="category" maxLength={60} defaultValue={data.category ?? ''} />
                </Field>
                <Field label="Thẻ, cách nhau bằng dấu phẩy">
                  <Input name="tags" defaultValue={data.tags.join(', ')} />
                </Field>
                <Field label="Tự đăng vào lúc (giờ Việt Nam)">
                  <Input
                    name="publishAt"
                    type="datetime-local"
                    defaultValue={toLocal(data.publishAt)}
                  />
                </Field>
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name="showPrices" defaultChecked={data.showPrices} />
                  Công khai học phí trên trang khóa học
                </label>
                <Button type="submit" disabled={write.isPending}>
                  Lưu
                </Button>
              </form>
            )}
            {data.revisions.map((r) => (
              <p key={r.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                <span>
                  {new Date(r.createdAt).toLocaleString('vi-VN')} · {r.title}
                </span>
                <Button
                  variant="outline"
                  className="ml-auto"
                  onClick={() =>
                    write.mutate({
                      method: 'POST',
                      path: `/cms/pages/${id}/revisions/${r.id}/restore`,
                      body: {},
                    })
                  }
                >
                  Khôi phục vào bản nháp
                </Button>
              </p>
            ))}
          </>
        )}
      </Loaded>
    </section>
  );
}
