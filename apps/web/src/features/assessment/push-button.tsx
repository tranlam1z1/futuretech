'use client';

import { publicKeysSchema } from '@futuretech/contracts';
import { Button, FormError } from '@futuretech/ui';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiGet, apiSend } from '../../lib/api-client';

const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };

/** Shown only where the server has push keys and the browser can receive pushes. */
export function PushButton() {
  const keys = useQuery({
    queryKey: ['public-keys'],
    queryFn: () => apiGet('/public/keys', publicKeysSchema),
  });
  const enable = useMutation({
    mutationFn: async (applicationServerKey: string) => {
      if ((await Notification.requestPermission()) !== 'granted') {
        throw new Error('Trình duyệt đang chặn thông báo. Hãy cho phép rồi bấm lại.');
      }
      const worker = await navigator.serviceWorker.ready;
      const subscription = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      await apiSend('POST', '/me/push', subscription.toJSON(), anything);
    },
  });
  const key = keys.data?.push;
  if (!key || typeof window === 'undefined' || !('PushManager' in window)) return null;
  return (
    <>
      <Button variant="outline" disabled={enable.isPending} onClick={() => enable.mutate(key)}>
        {enable.isSuccess ? 'Đã bật thông báo đẩy' : 'Bật thông báo đẩy'}
      </Button>
      <FormError message={enable.error?.message} />
    </>
  );
}
