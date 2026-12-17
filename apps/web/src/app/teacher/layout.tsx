import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PortalGate } from '../../features/portal/portal-gate';

export const metadata: Metadata = {
  title: 'Cổng giáo viên',
  robots: { index: false, follow: false },
};

const LINKS = [
  { href: '/teacher', label: 'Tổng quan' },
  { href: '/teacher/notifications', label: 'Thông báo' },
  { href: '/teacher/classes', label: 'Lớp của tôi' },
  { href: '/teacher/schedule', label: 'Lịch dạy' },
  { href: '/staff/curriculum', label: 'Bài giảng và học liệu' },
  { href: '/staff/reports', label: 'Báo cáo tiến độ' },
];

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <PortalGate area="Cổng giáo viên" permission="schedule:own" signInPath="/login" links={LINKS}>
      {children}
    </PortalGate>
  );
}
