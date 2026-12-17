'use client';

import { forumClassesSchema, forumSchema } from '@futuretech/contracts';
import { Button, EmptyState, Field, FormError, Input, Select } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { cardClass, formText, Loaded } from './common';

export function ForumPanel() {
  const client = useQueryClient();
  const [picked, setPicked] = useState('');
  const classes = useQuery({
    queryKey: ['forum-classes'],
    queryFn: () => apiGet('/forum/classes', forumClassesSchema),
  });
  const classId = picked || classes.data?.items[0]?.id || '';
  const posts = useQuery({
    queryKey: ['forum', classId],
    queryFn: () => apiGet(`/forum/classes/${classId}`, forumSchema),
    enabled: !!classId,
  });
  const write = useMutation({
    mutationFn: ({
      method,
      path,
      body,
    }: {
      method: 'POST' | 'PATCH';
      path: string;
      body: object;
    }) => apiSend(method, path, body, forumSchema),
    onSuccess: (data) => client.setQueryData(['forum', classId], data),
  });
  const send = (parentId: string | null) => (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    write.mutate(
      {
        method: 'POST',
        path: `/forum/classes/${classId}`,
        body: { body: formText(new FormData(form), 'body'), parentId },
      },
      { onSuccess: () => form.reset() },
    );
  };
  const hide = (id: string, hidden: boolean) =>
    write.mutate({ method: 'PATCH', path: `/forum/posts/${id}`, body: { hidden } });

  return (
    <Loaded query={classes}>
      {({ items }) =>
        items.length === 0 ? (
          <EmptyState title="Bạn chưa có lớp nào để hỏi đáp" />
        ) : (
          <div className="space-y-4">
            <Field label="Lớp">
              <Select value={classId} onChange={(e) => setPicked(e.target.value)}>
                {items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <FormError message={write.error?.message} />
            <form className="flex gap-2" onSubmit={send(null)}>
              <Input name="body" required maxLength={2000} aria-label="Câu hỏi của bạn" />
              <Button type="submit" disabled={write.isPending}>
                Đăng câu hỏi
              </Button>
            </form>
            <Loaded query={posts}>
              {(forum) =>
                forum.items.length === 0 ? (
                  <EmptyState title="Chưa có câu hỏi" />
                ) : (
                  <ul className="space-y-3">
                    {forum.items.map((p) => (
                      <li key={p.id} className={`${cardClass} space-y-2`}>
                        <p>
                          <strong>{p.authorName}:</strong> {p.body}
                          {p.hidden && <em className="text-muted-foreground"> (đã ẩn)</em>}
                        </p>
                        {forum.canModerate && (
                          <Button variant="outline" onClick={() => hide(p.id, !p.hidden)}>
                            {p.hidden ? 'Hiện lại' : 'Ẩn'}
                          </Button>
                        )}
                        <ul className="space-y-1 border-l-2 border-border pl-3">
                          {p.replies.map((r) => (
                            <li key={r.id}>
                              <strong>{r.authorName}:</strong> {r.body}
                              {r.hidden && <em className="text-muted-foreground"> (đã ẩn)</em>}
                              {forum.canModerate && (
                                <Button variant="outline" onClick={() => hide(r.id, !r.hidden)}>
                                  {r.hidden ? 'Hiện lại' : 'Ẩn'}
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                        {!p.hidden && (
                          <form className="flex gap-2" onSubmit={send(p.id)}>
                            <Input name="body" required maxLength={2000} aria-label="Trả lời" />
                            <Button type="submit" variant="outline" disabled={write.isPending}>
                              Trả lời
                            </Button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )
              }
            </Loaded>
          </div>
        )
      }
    </Loaded>
  );
}
