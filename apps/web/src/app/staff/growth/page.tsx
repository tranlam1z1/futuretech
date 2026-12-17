'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import {
  KpiSection,
  ReconcileSection,
  SegmentsSection,
  WorkflowSection,
} from '../../../features/crm/growth-panels';
import { StageLabelSection } from '../../../features/crm/stage-labels';
import { TrialSlotSection } from '../../../features/crm/trial-slots';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Chỉ tiêu, phân khúc, đối soát</h1>
      <WithAnyPermission any={['reports:read', 'leads:read', 'finance:manage']}>
        {(has) => (
          <div className="space-y-8">
            {has('reports:read') && <KpiSection canSet={has('finance:refund')} />}
            {has('leads:read') && <SegmentsSection />}
            {has('leads:assign') && <TrialSlotSection />}
            {has('leads:assign') && <WorkflowSection />}
            {has('leads:assign') && <StageLabelSection />}
            {has('finance:manage') && <ReconcileSection />}
          </div>
        )}
      </WithAnyPermission>
    </>
  );
}
