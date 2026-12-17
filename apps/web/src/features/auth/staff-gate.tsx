'use client';

import { AppShell, Button, cn, ErrorState, LoadingState } from '@futuretech/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { ApiRequestError } from '../../lib/api-client';
import { landingFor, mayUseStaffArea } from '../../lib/landing';
import { useMe } from './use-me';
import { useSignOut } from './use-sign-out';

const LINKS = [
  { href: '/staff', label: 'Tổng quan' },
  { href: '/staff/notifications', label: 'Thông báo' },
  { href: '/staff/classes', label: 'Lớp học', permission: 'classes:read' },
  { href: '/staff/calendar', label: 'Lịch', permission: 'classes:read' },
  { href: '/staff/students', label: 'Học viên', permission: 'students:read' },
  { href: '/staff/curriculum', label: 'Chương trình', permission: 'curriculum:read' },
  { href: '/staff/leads', label: 'Tuyển sinh', permission: 'leads:read' },
  { href: '/staff/cms', label: 'Website', permission: 'cms:read' },
  { href: '/staff/trials', label: 'Học thử', permission: 'leads:read' },
  { href: '/staff/tasks', label: 'Việc của tôi', permission: 'leads:read' },
  { href: '/staff/dashboard', label: 'Điều hành', permission: 'reports:read' },
  { href: '/staff/reports', label: 'Báo cáo', permission: 'classes:read' },
  { href: '/staff/contracts', label: 'Hợp đồng', permission: 'finance:read' },
  { href: '/staff/receivables', label: 'Công nợ', permission: 'finance:read' },
  { href: '/staff/pricing', label: 'Bảng giá', permission: 'finance:read' },
  { href: '/staff/tickets', label: 'Phản hồi', permission: 'support:work' },
  { href: '/staff/campaigns', label: 'Chiến dịch', permission: 'campaigns:manage' },
  { href: '/staff/equipment', label: 'Học cụ', permission: 'inventory:manage' },
  { href: '/staff/forum', label: 'Hỏi đáp', permission: 'assessment:work' },
  { href: '/staff/workforce', label: 'Nhân sự' },
  {
    href: '/staff/growth',
    label: 'Chỉ tiêu, đối soát',
    permission: ['reports:read', 'finance:manage'],
  },
  { href: '/staff/competitions', label: 'Cuộc thi', permission: 'classes:manage' },
  { href: '/staff/developer', label: 'API & webhook', permission: 'integrations:manage' },
  { href: '/staff/imports', label: 'Nhập/xuất', permission: 'integrations:manage' },
  { href: '/teacher', label: 'Giảng dạy', permission: 'schedule:own' },
  { href: '/staff/settings', label: 'Cài đặt' },
];

/** Shows staff pages only to a fully signed-in account. Data is guarded by the API. */
export function StaffGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const signOut = useSignOut();
  const signedOut = me.isError && me.error instanceof ApiRequestError && me.error.status === 401;
  // Parents and students have their own portals.
  const finished = me.data && !me.data.nextStep ? me.data : undefined;
  const elsewhere =
    finished && !mayUseStaffArea(finished.permissions) ? landingFor(finished.permissions) : null;
  const target = signedOut || me.data?.nextStep ? '/login' : elsewhere;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (me.isPending || target) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  return (
    <AppShell
      area="Cổng nhân viên"
      nav={
        <>
          {LINKS.filter(
            (link) =>
              !link.permission ||
              [link.permission].flat().some((p) => me.data.permissions.includes(p)),
          ).map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center rounded-md px-3 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                pathname === href && 'bg-muted font-medium',
              )}
            >
              {label}
            </Link>
          ))}
          <Button variant="outline" onClick={() => void signOut()}>
            Đăng xuất
          </Button>
        </>
      }
    >
      <p className="mb-2 text-sm text-muted-foreground">Xin chào, {me.data.name}</p>
      {children}
    </AppShell>
  );
}
