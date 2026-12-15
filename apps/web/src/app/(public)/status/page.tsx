import type { Metadata } from 'next';
import { HealthPanel } from '../../../features/health/health-panel';

export const metadata: Metadata = { title: 'Trạng thái hệ thống', robots: { index: false } };

export default function StatusPage() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Trạng thái hệ thống</h1>
      <HealthPanel />
    </>
  );
}
