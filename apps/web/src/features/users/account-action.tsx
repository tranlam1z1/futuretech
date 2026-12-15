'use client';

import { temporaryPasswordSchema, type UserView } from '@futuretech/contracts';
import { Button, ConfirmDialog, Dialog } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { apiAction, apiSend } from '../../lib/api-client';

export type Action = 'disable' | 'enable' | 'reset-password' | 'reset-mfa';

const COPY: Record<Action, { title: string; confirm: string; effect: string }> = {
  disable: {
    title: 'Khóa tài khoản',
    confirm: 'Khóa tài khoản',
    effect: 'sẽ bị đăng xuất ngay và không đăng nhập được nữa.',
  },
  enable: { title: 'Mở khóa tài khoản', confirm: 'Mở khóa', effect: 'sẽ đăng nhập lại được.' },
  'reset-password': {
    title: 'Đặt lại mật khẩu',
    confirm: 'Đặt lại mật khẩu',
    effect: 'sẽ bị đăng xuất và nhận một mật khẩu tạm mới.',
  },
  'reset-mfa': {
    title: 'Đặt lại xác thực hai bước',
    confirm: 'Đặt lại xác thực',
    effect: 'sẽ bị đăng xuất và phải thiết lập lại ứng dụng xác thực.',
  },
};

export function AccountActionDialog({
  action,
  user,
  onClose,
  onDone,
  onPassword,
}: {
  action: Action;
  user: UserView;
  onClose: () => void;
  onDone: () => void;
  onPassword: (value: string) => void;
}) {
  const run = useMutation({
    mutationFn: async () => {
      const path = `/users/${user.id}/${action}`;
      if (action !== 'reset-password') return apiAction(path);
      const result = await apiSend('POST', path, {}, temporaryPasswordSchema);
      onPassword(result.temporaryPassword);
    },
    onSuccess: () => {
      onDone();
      onClose();
    },
  });
  const copy = COPY[action];
  return (
    <ConfirmDialog
      title={copy.title}
      message={`${user.name} ${copy.effect}`}
      confirmLabel={copy.confirm}
      busy={run.isPending}
      error={run.error?.message}
      onConfirm={() => run.mutate()}
      onClose={onClose}
    />
  );
}

export function TemporaryPasswordDialog({
  value,
  onClose,
}: {
  value: string;
  onClose: () => void;
}) {
  return (
    <Dialog title="Mật khẩu tạm" onClose={onClose}>
      <p className="text-sm">
        Gửi mật khẩu này cho đúng người. Nó chỉ hiển thị một lần và phải đổi ở lần đăng nhập đầu.
      </p>
      <p
        data-testid="temporary-password"
        className="my-4 rounded-md bg-muted p-3 text-center font-mono break-all"
      >
        {value}
      </p>
      <div className="flex justify-end">
        <Button onClick={onClose}>Đã ghi lại</Button>
      </div>
    </Dialog>
  );
}
