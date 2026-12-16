'use client';

import { childSchema } from '@futuretech/contracts';
import { ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { FamilyResults } from '../assessment/family-results';
import { PortalSchedule } from '../academic/portal-schedule';
import { ProfileCard } from './profile-card';

export function StudentView() {
  const profile = useQuery({
    queryKey: ['me', 'student'],
    queryFn: () => apiGet('/me/student', childSchema),
  });
  if (profile.isPending) return <LoadingState />;
  if (profile.isError) {
    return (
      <ErrorState description={profile.error.message} onRetry={() => void profile.refetch()} />
    );
  }
  return (
    <>
      <ProfileCard child={profile.data} />
      <PortalSchedule path="/me/student/schedule" />
      <FamilyResults base="/me/student" />
    </>
  );
}
