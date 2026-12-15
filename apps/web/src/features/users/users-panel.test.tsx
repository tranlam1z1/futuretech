import { fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderWithQuery, stubApi } from '../../test/render';
import { UsersPanel } from './users-panel';

const user = {
  id: 'u1',
  name: 'Trần Giáo Viên',
  email: 'gv@example.test',
  phone: null,
  disabled: false,
  mustChangePassword: false,
  mfaEnabled: false,
  version: 1,
  roles: [],
};
const page = (items: unknown[]) => () =>
  [200, { items, page: 1, pageSize: 20, total: items.length }] as [number, unknown];
const routes = (items: unknown[]) => ({
  'GET /users': page(items),
  'GET /branches': page([]),
});

test('invites the administrator to act when there are no accounts', async () => {
  stubApi(routes([]));
  renderWithQuery(<UsersPanel canManage />);
  expect(await screen.findByText('Chưa có tài khoản nào')).toBeDefined();
});

test('confirms by name before disabling an account', async () => {
  const calls = stubApi({
    ...routes([user]),
    'POST /users/u1/disable': () => [200, { ...user, disabled: true }],
  });
  renderWithQuery(<UsersPanel canManage />);
  const open = async () =>
    fireEvent.click(await screen.findByRole('button', { name: 'Khóa Trần Giáo Viên' }));

  await open();
  expect(screen.getByRole('dialog').textContent).toContain('Trần Giáo Viên');
  fireEvent.click(screen.getByRole('button', { name: 'Hủy' }));
  expect(calls().filter((c) => c.startsWith('POST'))).toEqual([]);

  await open();
  fireEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản' }));
  await expect.poll(() => calls()).toContain('POST /users/u1/disable');
});

test('offers no changes to someone who may only read', async () => {
  stubApi(routes([user]));
  renderWithQuery(<UsersPanel canManage={false} />);
  await screen.findByText('Trần Giáo Viên');
  expect(screen.queryByRole('button', { name: /Khóa|Sửa|Thêm/ })).toBeNull();
});

test('shows the one-time password after creating an account', async () => {
  stubApi({
    ...routes([]),
    'POST /users': () => [201, { user, temporaryPassword: 'Tmp-Password-1234' }],
  });
  renderWithQuery(<UsersPanel canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm tài khoản' }));
  fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Trần Giáo Viên' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'gv@example.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
  expect(await screen.findByText('Tmp-Password-1234')).toBeDefined();
});
