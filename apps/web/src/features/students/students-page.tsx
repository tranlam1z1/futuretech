'use client';

import { ErrorState, LoadingState, NoPermissionState } from '@futuretech/ui';
import type { ReactNode } from 'react';
import { useMe } from '../auth/use-me';

/** Hiding controls is a convenience; the API checks every request. */
export function WithStudentAccess({ children }: { children: (canManage: boolean) => ReactNode }) {
  const me = useMe();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  if (!me.data.permissions.includes('students:read')) return <NoPermissionState />;
  return <>{children(me.data.permissions.includes('students:manage'))}</>;
}
