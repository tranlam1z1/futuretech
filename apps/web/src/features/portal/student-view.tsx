'use client';

import { childSchema } from '@futuretech/contracts';
import { ErrorState, LoadingState } from '@futuretech/ui';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../../lib/api-client';
import { FamilyResults } from '../assessment/family-results';
import { PortalSchedule } from '../academic/portal-schedule';
import { AchievementsView, Materials } from '../family/family-panels';
import { CompetitionsPanel, JoinClass, Suggestions } from '../learning/learning-panels';
import { ProfileCard } from './profile-card';
import { ForumPanel } from '../operations/forum-panel';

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
      <Materials />
      <Suggestions base="/me/student" />
      <JoinClass />
      <CompetitionsPanel />
      <AchievementsView base="/me/student" />
      <section className="mt-6" aria-labelledby="forum">
        <h2 id="forum" className="mb-3 text-lg font-semibold">
          Hỏi đáp lớp
        </h2>
        <ForumPanel />
      </section>
    </>
  );
}
