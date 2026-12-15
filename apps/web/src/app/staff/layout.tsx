import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AreaShell } from '../../components/area-shell';

export const metadata: Metadata = {
  title: 'Cổng nhân viên',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <AreaShell area="Cổng nhân viên">{children}</AreaShell>;
}
