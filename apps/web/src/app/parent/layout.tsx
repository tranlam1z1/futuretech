import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PortalGate } from '../../features/portal/portal-gate';

export const metadata: Metadata = {
  title: 'Cổng phụ huynh',
  robots: { index: false, follow: false },
};

const LINKS = [
  { href: '/parent', label: 'Con của tôi' },
  { href: '/parent/notifications', label: 'Thông báo' },
];

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <PortalGate area="Cổng phụ huynh" permission="children:read" signInPath="/login" links={LINKS}>
      {children}
    </PortalGate>
  );
}
