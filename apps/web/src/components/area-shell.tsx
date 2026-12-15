'use client';

import { AppShell, cn } from '@futuretech/ui';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

// Only pages that exist are listed; each phase adds its own entries.
const LINKS = [
  { href: '/', label: 'Trang chủ' },
  { href: '/staff', label: 'Nhân viên' },
  { href: '/teacher', label: 'Giáo viên' },
  { href: '/student', label: 'Học viên' },
  { href: '/parent', label: 'Phụ huynh' },
  { href: '/status', label: 'Trạng thái' },
];

export function AreaShell({ area, children }: { area: string; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <AppShell
      area={area}
      nav={LINKS.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href ? 'page' : undefined}
          className={cn(
            'flex min-h-11 items-center rounded-md px-3 text-sm whitespace-nowrap hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
            pathname === href && 'bg-muted font-medium',
          )}
        >
          {label}
        </Link>
      ))}
    >
      {children}
    </AppShell>
  );
}
