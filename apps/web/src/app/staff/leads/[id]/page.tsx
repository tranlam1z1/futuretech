'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { LeadExtrasPanel } from '../../../../features/crm/lead-extras';
import { LeadView } from '../../../../features/crm/lead-view';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/leads" className="text-primary underline">
          Tuyển sinh
        </Link>{' '}
        / Chi tiết lead
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Chi tiết lead</h1>
      <WithAnyPermission any={['leads:read']}>
        {(has) => (
          <>
            <LeadView id={id} />
            <LeadExtrasPanel id={id} canWork={has('leads:work')} />
          </>
        )}
      </WithAnyPermission>
    </>
  );
}
