'use client';

import { WithCurriculum } from '../../../features/curriculum/access';
import { CatalogPanel } from '../../../features/curriculum/catalog-panel';
import { CertificateTemplateCard } from '../../../features/curriculum/certificate-template-card';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Chương trình đào tạo</h1>
      <WithCurriculum>{({ canManage }) => <CatalogPanel canManage={canManage} />}</WithCurriculum>
      <div className="mt-4">
        <CertificateTemplateCard />
      </div>
    </>
  );
}
