'use client';

import Link from 'next/link';
import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { PagesPanel } from '../../../features/cms/pages-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Website</h1>
      <WithAnyPermission any={['cms:read']}>
        {(has) => (
          <div className="space-y-4">
            {has('cms:publish') && (
              <Link
                href="/staff/cms/site"
                className="inline-flex min-h-11 items-center text-primary underline"
              >
                Cấu hình website (thương hiệu, menu, theo dõi)
              </Link>
            )}
            <Link
              href="/staff/cms/showcase"
              className="ml-4 inline-flex min-h-11 items-center text-primary underline"
            >
              Banner, hình ảnh, cảm nhận, sự kiện, media
            </Link>
            <PagesPanel canAuthor={has('cms:author')} />
          </div>
        )}
      </WithAnyPermission>
    </>
  );
}
