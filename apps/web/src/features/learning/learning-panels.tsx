'use client';

import {
  competitionListSchema,
  createdSecretSchema,
  developerSchema,
  suggestionsSchema,
} from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded, textareaClass } from '../operations/common';

const when = (iso: string) => new Date(iso).toLocaleString('vi-VN');
const toIso = (value: string) => new Date(`${value}:00+07:00`).toISOString();

export function Suggestions({ base }: { base: string }) {
  const data = useQuery({
    queryKey: ['suggestions', base],
    queryFn: () => apiGet(`${base}/suggestions`, suggestionsSchema),
  });
  if (!data.data?.items.length) return null;
  return (
    <section className={`${cardClass} mt-6`} aria-label="Gợi ý lộ trình">
      <h2 className="text-lg font-semibold">Khóa học gợi ý</h2>
      {data.data.items.map((c) => (
        <p key={c.name}>
          {c.programName} · {c.name} (cấp {c.level})
        </p>
      ))}
    </section>
  );
}

export function JoinClass() {
  const send = useMutation({
    mutationFn: (code: string) => apiAction('/me/student/join-class', { code }),
  });
  return (
    <section className="mt-6 space-y-2" aria-label="Vào lớp bằng mã">
      <h2 className="text-lg font-semibold">Vào lớp bằng mã</h2>
      <FormError message={send.error?.message} />
      {send.isSuccess && <p role="status">Đã gửi yêu cầu. Trung tâm sẽ xếp lớp cho bạn.</p>}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send.mutate(formText(new FormData(event.currentTarget), 'code'));
        }}
      >
        <Field label="Mã lớp">
          <Input name="code" required minLength={4} maxLength={20} />
        </Field>
        <Button type="submit" disabled={send.isPending}>
          Gửi
        </Button>
      </form>
    </section>
  );
}

export function CompetitionsPanel({ judge = false }: { judge?: boolean }) {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['competitions'],
    queryFn: () => apiGet('/competitions', competitionListSchema),
  });
  const write = useMutation({
    mutationFn: ({ method, path, body }: { method: 'POST' | 'PUT'; path: string; body: object }) =>
      apiSend(method, path, body, competitionListSchema),
    onSuccess: (data) => client.setQueryData(['competitions'], data),
  });
  return (
    <section className="mt-6 space-y-3" aria-label="Cuộc thi">
      <h2 className="text-lg font-semibold">Cuộc thi</h2>
      <FormError message={write.error?.message} />
      {judge && (
        <form
          className={`${cardClass} space-y-2`}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            write.mutate(
              {
                method: 'POST',
                path: '/competitions',
                body: {
                  title: formText(data, 'title'),
                  description: formText(data, 'description'),
                  startsAt: toIso(formText(data, 'startsAt')),
                  endsAt: toIso(formText(data, 'endsAt')),
                  published: data.get('published') === 'on',
                },
              },
              { onSuccess: () => form.reset() },
            );
          }}
        >
          <Field label="Tên cuộc thi">
            <Input name="title" required maxLength={150} />
          </Field>
          <Field label="Thể lệ">
            <textarea name="description" required rows={3} className={textareaClass} />
          </Field>
          <Field label="Bắt đầu">
            <Input name="startsAt" type="datetime-local" required />
          </Field>
          <Field label="Kết thúc">
            <Input name="endsAt" type="datetime-local" required />
          </Field>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" name="published" /> Mở cho học viên
          </label>
          <Button type="submit" disabled={write.isPending}>
            Tạo cuộc thi
          </Button>
        </form>
      )}
      <Loaded query={list}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="Chưa có cuộc thi" />
          ) : (
            <ul className="space-y-3">
              {items.map((c) => (
                <li key={c.id} className={`${cardClass} space-y-2`}>
                  <p className="font-medium">{c.title}</p>
                  <p className="whitespace-pre-line">{c.description}</p>
                  <p>
                    {when(c.startsAt)} đến {when(c.endsAt)}
                  </p>
                  {judge && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        write.mutate({
                          method: 'PUT',
                          path: `/competitions/${c.id}`,
                          body: {
                            title: c.title,
                            description: c.description,
                            startsAt: c.startsAt,
                            endsAt: c.endsAt,
                            published: !c.published,
                          },
                        })
                      }
                    >
                      {c.published ? 'Ẩn' : 'Mở'}
                    </Button>
                  )}
                  {c.entries.map((e) => (
                    <form
                      key={e.id}
                      className="flex flex-wrap items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const score = formText(new FormData(event.currentTarget), 'score');
                        write.mutate({
                          method: 'PUT',
                          path: `/competition-entries/${e.id}/score`,
                          body: { score: Number(score) },
                        });
                      }}
                    >
                      <span>
                        {e.studentName}: {e.note}
                      </span>
                      {e.link?.startsWith('https://') && (
                        <a
                          href={e.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline"
                        >
                          Sản phẩm
                        </a>
                      )}
                      <Input
                        name="score"
                        type="number"
                        min={0}
                        max={1000}
                        required
                        defaultValue={e.score ?? ''}
                        aria-label={`Điểm của ${e.studentName}`}
                      />
                      <Button type="submit" variant="outline">
                        Chấm
                      </Button>
                    </form>
                  ))}
                  {!judge && (
                    <>
                      {c.mine && (
                        <p>Bài đã nộp{c.mine.score !== null && ` · ${c.mine.score} điểm`}</p>
                      )}
                      <form
                        className="flex flex-wrap items-end gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const data = new FormData(event.currentTarget);
                          write.mutate({
                            method: 'PUT',
                            path: `/competitions/${c.id}/entry`,
                            body: {
                              link: formText(data, 'link') || null,
                              note: formText(data, 'note') || null,
                            },
                          });
                        }}
                      >
                        <Field label="Liên kết sản phẩm">
                          <Input name="link" type="url" defaultValue={c.mine?.link ?? ''} />
                        </Field>
                        <Field label="Mô tả">
                          <Input name="note" maxLength={2000} defaultValue={c.mine?.note ?? ''} />
                        </Field>
                        <Button type="submit" variant="outline" disabled={write.isPending}>
                          Nộp bài
                        </Button>
                      </form>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </section>
  );
}

export function DeveloperPanel() {
  const client = useQueryClient();
  const settings = useQuery({
    queryKey: ['developer'],
    queryFn: () => apiGet('/developer', developerSchema),
  });
  const create = useMutation({
    mutationFn: ({ path, body }: { path: string; body: object }) =>
      apiSend('POST', path, body, createdSecretSchema),
    onSuccess: () => client.invalidateQueries({ queryKey: ['developer'] }),
  });
  const change = useMutation({
    mutationFn: (path: string) => apiSend('POST', path, {}, developerSchema),
    onSuccess: (data) => client.setQueryData(['developer'], data),
  });
  const submit = (path: string, field: string) => (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    create.mutate(
      { path, body: { [field]: formText(new FormData(form), field) } },
      { onSuccess: () => form.reset() },
    );
  };
  return (
    <div className="space-y-4">
      <FormError message={create.error?.message ?? change.error?.message} />
      {create.data && (
        <p role="status" className={cardClass}>
          Chép ngay, khóa bí mật này chỉ hiện một lần:{' '}
          <code className="break-all">{create.data.secret}</code>
        </p>
      )}
      <form className="flex flex-wrap items-end gap-2" onSubmit={submit('/developer/keys', 'name')}>
        <Field label="Tên API key">
          <Input name="name" required maxLength={100} />
        </Field>
        <Button type="submit">Tạo key</Button>
      </form>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={submit('/developer/webhooks', 'url')}
      >
        <Field label="Địa chỉ nhận webhook (https)">
          <Input name="url" type="url" required maxLength={500} />
        </Field>
        <Button type="submit">Thêm webhook</Button>
      </form>
      <Loaded query={settings}>
        {({ keys, webhooks }) => (
          <div className="space-y-2">
            {keys.map((k) => (
              <p key={k.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                Key {k.name}
                {k.revokedAt ? (
                  <span>đã thu hồi</span>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => change.mutate(`/developer/keys/${k.id}/revoke`)}
                  >
                    Thu hồi {k.name}
                  </Button>
                )}
              </p>
            ))}
            {webhooks.map((w) => (
              <p key={w.id} className={`${cardClass} flex flex-wrap items-center gap-3`}>
                <span className="break-all">{w.url}</span>
                {w.lastError && <span>Lỗi: {w.lastError}</span>}
                <Button
                  variant="outline"
                  onClick={() => change.mutate(`/developer/webhooks/${w.id}/toggle`)}
                >
                  {w.active ? 'Tắt' : 'Bật'}
                </Button>
              </p>
            ))}
          </div>
        )}
      </Loaded>
    </div>
  );
}
