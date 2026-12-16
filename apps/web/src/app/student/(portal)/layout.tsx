import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PortalGate } from '../../../features/portal/portal-gate';

export const metadata: Metadata = {
  title: 'Cổng học viên',
  robots: { index: false, follow: false },
};

const LINKS = [
  { href: '/student', label: 'Hồ sơ' },
  { href: '/student/assignments', label: 'Bài tập' },
  { href: '/student/notifications', label: 'Thông báo' },
];

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <PortalGate
      area="Cổng học viên"
      permission="self:read"
      signInPath="/student/enter"
      links={LINKS}
    >
      {children}
    </PortalGate>
  );
}
