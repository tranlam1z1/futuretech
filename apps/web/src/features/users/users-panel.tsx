'use client';

import { branchPageSchema, userPageSchema, type UserView } from '@futuretech/contracts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Pagination,
  Table,
} from '@futuretech/ui';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet } from '../../lib/api-client';
import { ROLE_LABELS } from '../../lib/labels';
import { type Action, AccountActionDialog, TemporaryPasswordDialog } from './account-action';
import { CreateUserDialog, EditUserDialog, RolesDialog } from './user-forms';

type Open =
  | { kind: 'create' }
  | { kind: 'edit' | 'roles'; user: UserView }
  | { kind: 'action'; action: Action; user: UserView }
  | null;

const HEADERS = ['Họ tên', 'Liên hệ', 'Vai trò', 'Trạng thái', 'Thao tác'];

export function UsersPanel({ canManage }: { canManage: boolean }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Open>(null);
  const [password, setPassword] = useState<string>();
  const client = useQueryClient();

  const users = useQuery({
    queryKey: ['users', page, search],
    queryFn: () =>
      apiGet(`/users?page=${page}&search=${encodeURIComponent(search)}`, userPageSchema),
    placeholderData: keepPreviousData,
  });
  const branches = useQuery({
    queryKey: ['branches', 'all'],
    // shortcut: first 100 branches fill the pickers; add search when there are more.
    queryFn: () => apiGet('/branches?pageSize=100', branchPageSchema),
  });

  const close = () => setOpen(null);
  const changed = () => void client.invalidateQueries({ queryKey: ['users'] });
  const saved = () => {
    close();
    changed();
  };
  const branchList = branches.data?.items ?? [];

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-72">
          <Field label="Tìm tài khoản">
            <Input
              type="search"
              value={search}
              placeholder="Tên, email, số điện thoại"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </Field>
        </div>
        {canManage && <Button onClick={() => setOpen({ kind: 'create' })}>Thêm tài khoản</Button>}
      </div>

      {users.isPending && <LoadingState />}
      {users.isError && (
        <ErrorState description={users.error.message} onRetry={() => void users.refetch()} />
      )}
      {users.data?.total === 0 && (
        <EmptyState
          title={search ? 'Không tìm thấy tài khoản phù hợp' : 'Chưa có tài khoản nào'}
          description={search ? 'Thử từ khóa khác.' : 'Thêm tài khoản để nhân viên đăng nhập.'}
        />
      )}
      {users.data && users.data.total > 0 && (
        <>
          <Table label="Danh sách tài khoản" headers={HEADERS}>
            {users.data.items.map((user) => (
              <tr key={user.id}>
                <td className="font-medium">{user.name}</td>
                <td>{user.email ?? user.phone}</td>
                <td>{user.roles.map((r) => ROLE_LABELS[r.role]).join(', ') || '—'}</td>
                <td>{user.disabled ? 'Đã khóa' : 'Hoạt động'}</td>
                <td>{canManage && <RowActions user={user} onOpen={setOpen} />}</td>
              </tr>
            ))}
          </Table>
          <Pagination {...users.data} onPage={setPage} />
        </>
      )}

      {open?.kind === 'create' && (
        <CreateUserDialog
          branches={branchList}
          onClose={close}
          onSaved={saved}
          onPassword={setPassword}
        />
      )}
      {open?.kind === 'edit' && <EditUserDialog user={open.user} onClose={close} onSaved={saved} />}
      {open?.kind === 'roles' && (
        <RolesDialog user={open.user} branches={branchList} onClose={close} onSaved={saved} />
      )}
      {open?.kind === 'action' && (
        <AccountActionDialog
          action={open.action}
          user={open.user}
          onClose={close}
          onDone={changed}
          onPassword={setPassword}
        />
      )}
      {password && (
        <TemporaryPasswordDialog value={password} onClose={() => setPassword(undefined)} />
      )}
    </Card>
  );
}

function RowActions({ user, onOpen }: { user: UserView; onOpen: (open: Open) => void }) {
  const button = (label: string, open: Open) => (
    <Button variant="outline" aria-label={`${label} ${user.name}`} onClick={() => onOpen(open)}>
      {label}
    </Button>
  );
  const action = (label: string, name: Action) =>
    button(label, { kind: 'action', action: name, user });
  return (
    <div className="flex flex-wrap gap-1">
      {button('Sửa', { kind: 'edit', user })}
      {button('Vai trò', { kind: 'roles', user })}
      {action('Đặt lại mật khẩu', 'reset-password')}
      {user.mfaEnabled && action('Đặt lại MFA', 'reset-mfa')}
      {user.disabled ? action('Mở khóa', 'enable') : action('Khóa', 'disable')}
    </div>
  );
}
