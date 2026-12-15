import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { LoginFlow } from './login-flow';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
beforeEach(() => replace.mockClear());

const signedOut = () =>
  [401, failure('UNAUTHENTICATED', 'Vui lòng đăng nhập')] as [number, unknown];
const me = (nextStep: string | null) => () =>
  [200, { id: 'u', name: 'A', roles: [], permissions: [], nextStep }] as [number, unknown];
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

test('validates before calling the server', async () => {
  const calls = stubApi({ 'GET /auth/me': signedOut });
  renderWithQuery(<LoginFlow />);
  await screen.findByLabelText('Email hoặc số điện thoại');
  submit('Đăng nhập');

  expect(await screen.findByText('Nhập email hoặc số điện thoại')).toBeDefined();
  expect(screen.getByText('Nhập mật khẩu')).toBeDefined();
  expect(calls()).toEqual(['GET /auth/me']);
});

test('shows the server refusal and keeps what was typed', async () => {
  stubApi({
    'GET /auth/me': signedOut,
    'POST /auth/login': () => [
      401,
      failure('INVALID_CREDENTIALS', 'Thông tin đăng nhập không đúng'),
    ],
  });
  renderWithQuery(<LoginFlow />);
  await screen.findByLabelText('Email hoặc số điện thoại');
  type('Email hoặc số điện thoại', 'a@example.test');
  type('Mật khẩu', 'wrong-password');
  submit('Đăng nhập');

  expect((await screen.findByRole('alert')).textContent).toContain('không đúng');
  expect(screen.getByLabelText<HTMLInputElement>('Email hoặc số điện thoại').value).toBe(
    'a@example.test',
  );
});

test.each([
  ['MFA_VERIFY', 'Mã xác thực'],
  ['PASSWORD_CHANGE', 'Mật khẩu mới'],
])('asks for what step %s needs', async (step, label) => {
  stubApi({ 'GET /auth/me': me(step) });
  renderWithQuery(<LoginFlow />);
  expect(await screen.findByLabelText(label)).toBeDefined();
  expect(replace).not.toHaveBeenCalled();
});

test('requires the same new password twice', async () => {
  const calls = stubApi({ 'GET /auth/me': me('PASSWORD_CHANGE') });
  renderWithQuery(<LoginFlow />);
  await screen.findByLabelText('Mật khẩu mới');
  type('Mật khẩu hiện tại', 'temporary-password');
  type('Mật khẩu mới', 'a-long-new-password');
  type('Nhập lại mật khẩu mới', 'a-long-new-passwore');
  submit('Đổi mật khẩu');
  expect(await screen.findByText('Hai mật khẩu không khớp')).toBeDefined();
  expect(calls()).toEqual(['GET /auth/me']);
});

test('goes to the staff area once nothing is pending', async () => {
  stubApi({ 'GET /auth/me': me(null) });
  renderWithQuery(<LoginFlow />);
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/staff'));
});

test.each([
  [['children:read'], '/parent'],
  [['self:read'], '/student'],
  [['schedule:own', 'curriculum:read'], '/teacher'],
  [['classes:read', 'schedule:own'], '/staff'],
  [['students:read', 'children:read'], '/staff'],
])('lands an account with %j on %s', async (permissions, path) => {
  stubApi({
    'GET /auth/me': () => [200, { id: 'u', name: 'A', roles: [], permissions, nextStep: null }],
  });
  renderWithQuery(<LoginFlow />);
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(path));
});
