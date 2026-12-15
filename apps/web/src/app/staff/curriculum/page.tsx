'use client';

import { WithCurriculum } from '../../../features/curriculum/access';
import { CatalogPanel } from '../../../features/curriculum/catalog-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Chương trình đào tạo</h1>
      <WithCurriculum>{({ canManage }) => <CatalogPanel canManage={canManage} />}</WithCurriculum>
    </>
  );
}
