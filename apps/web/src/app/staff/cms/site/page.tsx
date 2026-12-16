'use client';

import Link from 'next/link';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { SiteSettingsForm } from '../../../../features/cms/site-settings-form';

export default function Page() {
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/cms" className="text-primary underline">
          Website
        </Link>{' '}
        / Cấu hình
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Cấu hình website</h1>
      <WithAnyPermission any={['cms:publish']}>{() => <SiteSettingsForm />}</WithAnyPermission>
    </>
  );
}
