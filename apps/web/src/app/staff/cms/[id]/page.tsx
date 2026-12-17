'use client';

import Link from 'next/link';
import { use } from 'react';
import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { PageExtras } from '../../../../features/cms/page-extras';
import { PageEditor } from '../../../../features/cms/page-editor';

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-2 text-sm">
        <Link href="/staff/cms" className="text-primary underline">
          Website
        </Link>{' '}
        / Soạn trang
      </nav>
      <h1 className="mb-4 text-2xl font-semibold">Soạn trang</h1>
      <WithAnyPermission any={['cms:read']}>
        {(has) => (
          <>
            <PageEditor id={id} canPublish={has('cms:publish')} />
            <PageExtras id={id} canPublish={has('cms:publish')} />
          </>
        )}
      </WithAnyPermission>
    </>
  );
}
