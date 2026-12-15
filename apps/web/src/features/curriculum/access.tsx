'use client';

import { ErrorState, LoadingState, NoPermissionState } from '@futuretech/ui';
import type { ReactNode } from 'react';
import { useMe } from '../auth/use-me';

export interface CurriculumRights {
  canManage: boolean;
  canAuthor: boolean;
}

/** Hiding controls is a convenience; the API checks every request. */
export function WithCurriculum({
  children,
}: {
  children: (rights: CurriculumRights) => ReactNode;
}) {
  const me = useMe();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  const can = (permission: string) => me.data.permissions.includes(permission);
  if (!can('curriculum:read')) return <NoPermissionState />;
  return (
    <>{children({ canManage: can('curriculum:manage'), canAuthor: can('curriculum:author') })}</>
  );
}
