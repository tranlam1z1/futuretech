'use client';

import { WithAnyPermission } from '../../../../features/academic/with-permissions';
import { ShowcasePanel } from '../../../../features/cms/showcase-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Nội dung giới thiệu</h1>
      <WithAnyPermission any={['cms:read']}>
        {(has) => <ShowcasePanel canAuthor={has('cms:author')} canPublish={has('cms:publish')} />}
      </WithAnyPermission>
    </>
  );
}
