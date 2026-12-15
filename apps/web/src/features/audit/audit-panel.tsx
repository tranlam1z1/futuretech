'use client';

import { auditPageSchema } from '@futuretech/contracts';
import { Card, EmptyState, ErrorState, LoadingState, Pagination, Table } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';

const ACTIONS: Record<string, string> = {
  'auth.login': 'Đăng nhập',
  'auth.login_failed': 'Đăng nhập thất bại',
  'auth.logout': 'Đăng xuất',
  'auth.password_changed': 'Đổi mật khẩu',
  'auth.mfa_enabled': 'Bật xác thực hai bước',
  'auth.mfa_verified': 'Xác thực hai bước',
  'auth.recovery_code_used': 'Dùng mã khôi phục',
  'user.created': 'Tạo tài khoản',
  'user.updated': 'Sửa tài khoản',
  'user.roles_changed': 'Đổi vai trò',
  'user.disabled': 'Khóa tài khoản',
  'user.enabled': 'Mở khóa tài khoản',
  'user.password_reset': 'Đặt lại mật khẩu',
  'user.mfa_reset': 'Đặt lại xác thực hai bước',
  'branch.created': 'Tạo cơ sở',
  'branch.updated': 'Sửa cơ sở',
};

const HEADERS = ['Thời gian', 'Người thực hiện', 'Hành động', 'Đối tượng'];

const time = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'medium',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export function AuditPanel() {
  const [page, setPage] = useState(1);
  const events = useQuery({
    queryKey: ['audit', page],
    queryFn: () => apiGet(`/audit-events?page=${page}`, auditPageSchema),
  });
  return (
    <Card>
      {events.isPending && <LoadingState />}
      {events.isError && (
        <ErrorState description={events.error.message} onRetry={() => void events.refetch()} />
      )}
      {events.data?.total === 0 && <EmptyState title="Chưa có hoạt động nào" />}
      {events.data && events.data.total > 0 && (
        <>
          <Table label="Nhật ký hoạt động" headers={HEADERS}>
            {events.data.items.map((event) => (
              <tr key={event.id}>
                <td>{time.format(new Date(event.createdAt))}</td>
                <td>{event.actorName ?? 'Hệ thống / chưa đăng nhập'}</td>
                <td>{ACTIONS[event.action] ?? event.action}</td>
                <td className="font-mono text-xs">{event.objectId ?? '—'}</td>
              </tr>
            ))}
          </Table>
          <Pagination {...events.data} onPage={setPage} />
        </>
      )}
    </Card>
  );
}
