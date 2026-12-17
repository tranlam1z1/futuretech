'use client';

import { notificationListSchema, updatedCountSchema } from '@futuretech/contracts';
import { Button, Card, EmptyState, ErrorState, FormError, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';
import { dateTime } from './labels';
import { PushButton } from './push-button';

/** In-app notices. Email, Zalo and SMS are not connected yet, and the screen says so. */
export function Inbox() {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['inbox'],
    queryFn: () => apiGet('/me/notifications', notificationListSchema),
  });
  const read = useMutation({
    mutationFn: (ids: string[] | 'all') =>
      apiSend('POST', '/me/notifications/read', { ids }, updatedCountSchema),
    onSuccess: () => void client.invalidateQueries({ queryKey: ['inbox'] }),
  });
  if (list.isPending) return <LoadingState />;
  if (list.isError) {
    return <ErrorState description={list.error.message} onRetry={() => void list.refetch()} />;
  }
  const { items, unread } = list.data;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {unread} chưa đọc. Thông báo qua email, Zalo và SMS chưa được kết nối.
        </p>
        <PushButton />
        <Button
          variant="outline"
          disabled={unread === 0 || read.isPending}
          onClick={() => read.mutate('all')}
        >
          Đánh dấu đã đọc tất cả
        </Button>
      </div>
      <FormError message={read.error?.message} />
      {items.length === 0 ? (
        <EmptyState title="Chưa có thông báo" />
      ) : (
        <ul className="divide-y divide-border">
          {items.map((n) => (
            <li key={n.id} className="py-3 text-sm">
              <p className={n.read ? '' : 'font-semibold'}>
                {n.title}
                {n.childName && (
                  <span className="font-normal text-muted-foreground"> · {n.childName}</span>
                )}
              </p>
              <p className="whitespace-pre-wrap">{n.body}</p>
              <p className="text-muted-foreground">
                {dateTime(n.createdAt)}
                {!n.read && (
                  <Button
                    variant="outline"
                    className="ml-2"
                    aria-label={`Đánh dấu đã đọc: ${n.title}`}
                    onClick={() => read.mutate([n.id])}
                  >
                    Đã đọc
                  </Button>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
