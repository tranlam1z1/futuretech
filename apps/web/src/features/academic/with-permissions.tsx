'use client';

import { ErrorState, LoadingState, NoPermissionState } from '@futuretech/ui';
import type { ReactNode } from 'react';
import { useMe } from '../auth/use-me';

/** Hiding controls is a convenience; the API checks every request. */
export function WithAnyPermission({
  any,
  children,
}: {
  any: string[];
  children: (
    has: (permission: string) => boolean,
    roles: { role: string; branchId: string | null }[],
  ) => ReactNode;
}) {
  const me = useMe();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  const has = (permission: string) => me.data.permissions.includes(permission);
  if (!any.some(has)) return <NoPermissionState />;
  return <>{children(has, me.data.roles)}</>;
}
