'use client';

import { WithAnyPermission } from '../../../features/academic/with-permissions';
import { EquipmentPanel } from '../../../features/operations/equipment-panel';

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Học cụ và bộ kit</h1>
      <WithAnyPermission any={['inventory:manage']}>{() => <EquipmentPanel />}</WithAnyPermission>
    </>
  );
}
