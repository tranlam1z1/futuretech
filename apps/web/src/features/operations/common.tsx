'use client';

import { branchPageSchema } from '@futuretech/contracts';
import { ErrorState, Field, LoadingState, Select } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { apiGet } from '../../lib/api-client';

export const useBranches = () =>
  useQuery({
    queryKey: ['branches', 'all'],
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
  });

export function BranchField({ name = 'branchId' }: { name?: string }) {
  const branches = useBranches();
  return (
    <Field label="Cơ sở">
      <Select key={branches.data ? 'ready' : 'loading'} name={name} required>
        {branches.data?.items.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Loading and failure of one query, then its content. */
export function Loaded<T>({
  query,
  children,
}: {
  query: {
    isPending: boolean;
    error: Error | null;
    data: T | undefined;
    refetch: () => unknown;
  };
  children: (data: T) => ReactNode;
}) {
  if (query.error) {
    return <ErrorState description={query.error.message} onRetry={() => void query.refetch()} />;
  }
  if (query.isPending || query.data === undefined) return <LoadingState />;
  return <>{children(query.data)}</>;
}

export const formText = (form: FormData, name: string) => String(form.get(name) ?? '').trim();

export const textareaClass = 'w-full rounded-md border border-border bg-surface p-2';
export const cardClass = 'rounded-lg border border-border bg-surface p-3 text-sm';
