import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PortalGate } from '../../../features/portal/portal-gate';

export const metadata: Metadata = {
  title: 'Cổng học viên',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <PortalGate area="Cổng học viên" permission="self:read" signInPath="/student/enter">
      {children}
    </PortalGate>
  );
}
