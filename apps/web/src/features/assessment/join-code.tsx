'use client';

import { joinCodeSchema } from '@futuretech/contracts';
import { Button, FormError } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiSend } from '../../lib/api-client';

export function JoinCode({ classId }: { classId: string }) {
  const create = useMutation({
    mutationFn: () => apiSend('POST', `/classes/${classId}/join-code`, {}, joinCodeSchema),
  });
  return (
    <div className="space-y-1 text-sm">
      <FormError message={create.error?.message} />
      <Button variant="outline" disabled={create.isPending} onClick={() => create.mutate()}>
        Tạo mã lớp mới
      </Button>
      {create.data && (
        <p role="status">
          Mã lớp: <strong>{create.data.code}</strong>, hết hạn{' '}
          {new Date(create.data.expiresAt).toLocaleDateString('vi-VN')}. Mã cũ không còn dùng được.
        </p>
      )}
    </div>
  );
}
