'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { LeadBoard } from '../../../features/crm/lead-board';
import { RoutingRulesSection } from '../../../features/crm/routing-rules';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Tuyển sinh</h1>
      <WithAnyPermission any={['leads:read']}>
        {(has) => (
          <>
            {has('leads:assign') && (
              <a
                href="/api/v1/lead-export"
                className="mb-3 inline-flex min-h-11 items-center text-primary underline"
              >
                Tải danh sách lead (CSV)
              </a>
            )}
            {has('leads:assign') && (
              <a
                href="/api/v1/lead-export.xlsx"
                className="mb-3 ml-4 inline-flex min-h-11 items-center text-primary underline"
              >
                Tải bản Excel
              </a>
            )}
            <LeadBoard canWork={has('leads:work')} />
            {has('leads:assign') && <RoutingRulesSection />}
          </>
        )}
      </WithAnyPermission>
    </>
  );
}
