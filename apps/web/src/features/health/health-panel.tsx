'use client';

import { dependencyNames, readinessSchema } from '@futuretech/contracts';
import { Button, Card, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import { apiGet } from '../../lib/api-client';

const LABELS = { database: 'Cơ sở dữ liệu', redis: 'Hàng đợi', storage: 'Kho tệp' } as const;

export function HealthPanel() {
  const health = useQuery({
    queryKey: ['health', 'ready'],
    queryFn: () => apiGet('/health/ready', readinessSchema),
    retry: false,
  });

  if (health.isPending) return <LoadingState title="Đang kiểm tra hệ thống…" />;
  if (health.isError) {
    return (
      <Card>
        <ErrorState
          title="Hệ thống chưa sẵn sàng"
          description={health.error.message}
          onRetry={() => void health.refetch()}
        />
      </Card>
    );
  }
  return (
    <Card>
      <ul className="divide-y divide-border">
        {dependencyNames.map((name) => (
          <li key={name} className="flex items-center justify-between py-3">
            <span>{LABELS[name]}</span>
            <span className="flex items-center gap-2 text-success">
              <CircleCheck aria-hidden className="size-4" />
              Hoạt động
            </span>
          </li>
        ))}
      </ul>
      <Button variant="outline" className="mt-4" onClick={() => void health.refetch()}>
        Kiểm tra lại
      </Button>
    </Card>
  );
}
