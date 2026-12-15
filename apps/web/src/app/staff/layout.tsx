import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StaffGate } from '../../features/auth/staff-gate';

export const metadata: Metadata = {
  title: 'Cổng nhân viên',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <StaffGate>{children}</StaffGate>;
}
