'use client';

import { childrenSchema } from '@futuretech/contracts';
import { Button, EmptyState, ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { FamilyResults } from '../assessment/family-results';
import { PortalSchedule } from '../academic/portal-schedule';
import { ChildExtras } from '../family/family-panels';
import { MessagesCard } from '../family/messages-card';
import { ConsentCard } from '../students/consent-card';
import { ProfileCard } from './profile-card';

/** Only children with a verified link come back from the server. */
export function ParentView() {
  const [selected, setSelected] = useState<string>();
  const children = useQuery({
    queryKey: ['me', 'children'],
    queryFn: () => apiGet('/me/children', childrenSchema),
  });
  if (children.isPending) return <LoadingState />;
  if (children.isError) {
    return (
      <ErrorState description={children.error.message} onRetry={() => void children.refetch()} />
    );
  }
  const items = children.data.items;
  const current = items.find((child) => child.id === selected) ?? items[0];
  if (!current) {
    return (
      <EmptyState
        title="Chưa có hồ sơ con"
        description="Trung tâm cần xác minh liên kết giữa bạn và học viên. Vui lòng liên hệ cơ sở."
      />
    );
  }
  return (
    <>
      {items.length > 1 && (
        <div role="group" aria-label="Chọn con" className="mb-4 flex flex-wrap gap-2">
          {items.map((child) => (
            <Button
              key={child.id}
              variant={child === current ? 'primary' : 'outline'}
              aria-pressed={child === current}
              onClick={() => setSelected(child.id)}
            >
              {child.name}
            </Button>
          ))}
        </div>
      )}
      <ProfileCard child={current} />
      <PortalSchedule path={`/me/children/${current.id}/schedule`} />
      <FamilyResults key={current.id} base={`/me/children/${current.id}`} />
      <ChildExtras key={`extra-${current.id}`} childId={current.id} />
      <MessagesCard key={`messages-${current.id}`} path={`/me/children/${current.id}/messages`} />
      <ConsentCard key={`consent-${current.id}`} base={`/me/children/${current.id}`} />
    </>
  );
}
