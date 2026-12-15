'use client';

import { AppShell, Button, cn, ErrorState, LoadingState } from '@futuretech/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { ApiRequestError } from '../../lib/api-client';
import { useMe } from './use-me';
import { useSignOut } from './use-sign-out';

const LINKS = [
  { href: '/staff', label: 'Tổng quan' },
  { href: '/staff/settings', label: 'Cài đặt' },
];

/** Shows staff pages only to a fully signed-in account. Data is guarded by the API. */
export function StaffGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const signOut = useSignOut();
  const signedOut = me.isError && me.error instanceof ApiRequestError && me.error.status === 401;
  const mustFinish = signedOut || Boolean(me.data?.nextStep);

  useEffect(() => {
    if (mustFinish) router.replace('/login');
  }, [mustFinish, router]);

  if (me.isPending || mustFinish) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  return (
    <AppShell
      area="Cổng nhân viên"
      nav={
        <>
          {LINKS.map(({ href, label }) => (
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
