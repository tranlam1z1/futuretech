'use client';

import { studentMessagesSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, Field, FormError, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { dateTime } from '../assessment/labels';

/** The conversation about one pupil. `staff` may mark a message as the periodic comment. */
export function MessagesCard({ path, staff = false }: { path: string; staff?: boolean }) {
  const client = useQueryClient();
  const [body, setBody] = useState('');
  const [review, setReview] = useState(false);
  const thread = useQuery({
    queryKey: ['messages', path],
    queryFn: () => apiGet(path, studentMessagesSchema),
  });
  const send = useMutation({
    mutationFn: () =>
      apiSend('POST', path, { body, review: review || undefined }, studentMessagesSchema),
    onSuccess: (data) => {
      setBody('');
      setReview(false);
      client.setQueryData(['messages', path], data);
    },
  });
  return (
    <Card>
      <h2 className="mb-2 font-semibold">
        {staff ? 'Trao đổi với phụ huynh' : 'Trao đổi với giáo viên'}
      </h2>
      {thread.isPending && <LoadingState />}
      {thread.isError && (
        <ErrorState description={thread.error.message} onRetry={() => void thread.refetch()} />
      )}
      {thread.data && (
        <ul className="mb-3 divide-y divide-border text-sm">
          {thread.data.items.length === 0 && <li className="py-2">Chưa có tin nhắn.</li>}
          {thread.data.items.map((m) => (
            <li key={m.id} className="py-2">
              <p className="font-medium">
                {m.authorName}
                {m.fromFamily && ' (phụ huynh)'}
                {m.review && ' · Nhận xét định kỳ'}
              </p>
              <p className="whitespace-pre-wrap">{m.body}</p>
              <p className="text-muted-foreground">{dateTime(m.createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) send.mutate();
        }}
      >
        <Field label="Nội dung">
          <textarea
            className="min-h-24 w-full rounded-md border border-border bg-background p-2 text-sm"
            maxLength={2000}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </Field>
        {staff && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} />
            Đây là nhận xét định kỳ
          </label>
        )}
        <Button type="submit" disabled={send.isPending}>
          Gửi tin nhắn
        </Button>
        <FormError message={send.error?.message} />
      </form>
    </Card>
  );
}
