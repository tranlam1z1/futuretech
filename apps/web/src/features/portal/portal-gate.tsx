'use client';

import { AppShell, Button, ErrorState, LoadingState, NoPermissionState } from '@futuretech/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { ApiRequestError } from '../../lib/api-client';
import { useMe } from '../auth/use-me';
import { useSignOut } from '../auth/use-sign-out';

/** Shows a portal only to a fully signed-in account that has it. Data is guarded by the API. */
export function PortalGate({
  area,
  permission,
  signInPath,
  links = [],
  children,
}: {
  area: string;
  permission: string;
  signInPath: string;
  links?: { href: string; label: string }[];
  children: ReactNode;
}) {
  const router = useRouter();
  const me = useMe();
  const signOut = useSignOut();
  const signedOut = me.isError && me.error instanceof ApiRequestError && me.error.status === 401;
  const target = signedOut ? signInPath : me.data?.nextStep ? '/login' : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (me.isPending || target) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  return (
    <AppShell
      area={area}
      nav={
        <>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex min-h-11 items-center rounded-md px-3 text-sm whitespace-nowrap hover:bg-muted"
            >
              {link.label}
            </Link>
          ))}
          <Button variant="outline" onClick={() => void signOut()}>
            Đăng xuất
          </Button>
        </>
      }
    >
      <p className="mb-2 text-sm text-muted-foreground">Xin chào, {me.data.name}</p>
      {me.data.permissions.includes(permission) ? children : <NoPermissionState />}
    </AppShell>
  );
}
