'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { SurveyList } from '../../../features/family/family-panels';
import { TicketsPanel } from '../../../features/operations/tickets-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Phản hồi và khiếu nại</h1>
      <WithAnyPermission any={['support:work']}>
        {() => (
          <>
            <TicketsPanel />
            <SurveyList />
          </>
        )}
      </WithAnyPermission>
    </>
  );
}
