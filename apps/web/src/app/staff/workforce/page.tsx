'use client';

import { ErrorState, LoadingState } from '@futuretech/ui';
import { useMe } from '../../../features/auth/use-me';
import { JobApplications } from '../../../features/operations/applications-panel';
import { StaffProfiles, Timesheets } from '../../../features/operations/workforce-panel';

export default function Page() {
  const me = useMe();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  const manages = me.data.permissions.includes('hr:manage');
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Nhân sự</h1>
      <Timesheets canApprove={manages} />
      {manages && <StaffProfiles />}
      {manages && <JobApplications />}
    </div>
  );
}
