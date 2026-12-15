import type { Metadata } from 'next';
import { SettingsView } from '../../../features/settings/settings-view';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function SettingsPage() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Cài đặt hệ thống</h1>
      <SettingsView />
    </>
  );
}
