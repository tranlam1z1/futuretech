'use client';

import { Button, ErrorState, LoadingState, NoPermissionState } from '@futuretech/ui';
import { useState } from 'react';
import { AuditPanel } from '../audit/audit-panel';
import { useMe } from '../auth/use-me';
import { BranchesPanel } from '../branches/branches-panel';
import { HostsPanel } from '../teaching/hosts-panel';
import { UsersPanel } from '../users/users-panel';

/** Hiding a section is a convenience; the API checks every request. */
export function SettingsView() {
  const me = useMe();
  const [selected, setSelected] = useState<string>();
  if (me.isPending) return <LoadingState />;
  if (me.isError) {
    return <ErrorState description={me.error.message} onRetry={() => void me.refetch()} />;
  }
  const can = (permission: string) => me.data.permissions.includes(permission);
  const sections = [
    {
      id: 'users',
      label: 'Tài khoản',
      allowed: can('users:read'),
      render: () => <UsersPanel canManage={can('users:manage')} />,
    },
    {
      id: 'branches',
      label: 'Cơ sở',
      allowed: can('branches:read'),
      render: () => <BranchesPanel canManage={can('branches:manage')} />,
    },
    {
      id: 'hosts',
      label: 'Liên kết ngoài',
      allowed: can('integrations:manage'),
      render: () => <HostsPanel />,
    },
    { id: 'audit', label: 'Nhật ký', allowed: can('audit:read'), render: () => <AuditPanel /> },
  ].filter((section) => section.allowed);
  const current = sections.find((s) => s.id === selected) ?? sections[0];
  if (!current) return <NoPermissionState />;

  return (
    <>
      <div role="group" aria-label="Mục cài đặt" className="mb-4 flex flex-wrap gap-2">
        {sections.map((section) => (
          <Button
            key={section.id}
            variant={section === current ? 'primary' : 'outline'}
            aria-pressed={section === current}
            onClick={() => setSelected(section.id)}
          >
            {section.label}
          </Button>
        ))}
      </div>
      {current.render()}
    </>
  );
}
