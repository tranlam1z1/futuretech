import { fireEvent, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { StudentDetailView } from './student-detail';

const guardian = {
  linkId: 'l1',
  guardianId: 'g1',
  name: 'Mẹ An',
  phone: '+84912345678',
  email: null,
  relationship: 'MOTHER',
  verified: false,
  hasAccount: false,
  version: 1,
};
const student = (guardians: unknown[] = [guardian]) => ({
  id: 's1',
  code: 'HV-000001',
  name: 'Bé An',
  birthDate: '2016-05-20',
  school: null,
  grade: null,
  interests: null,
  abilities: null,
  branchId: 'b1',
  active: true,
  version: 1,
  guardians,
});
const routes = (guardians?: unknown[]) => ({
  'GET /students/s1': () => [200, student(guardians)] as [number, unknown],
  'GET /branches': () =>
    [200, { items: [], page: 1, pageSize: 100, total: 0 }] as [number, unknown],
});

test('asks to confirm the in-person check before verifying a guardian', async () => {
  const calls = stubApi({
    ...routes(),
    'POST /guardian-links/l1/verify': () => [200, student([{ ...guardian, verified: true }])],
  });
  renderWithQuery(<StudentDetailView id="s1" canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Xác minh Mẹ An' }));
  expect(screen.getByRole('dialog').textContent).toContain('đối chiếu trực tiếp');
  expect(calls().filter((c) => c.startsWith('POST'))).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Đã đối chiếu, xác minh' }));
  await expect.poll(calls).toContain('POST /guardian-links/l1/verify');
});

test('issues a parent account only for a verified guardian and shows the password', async () => {
  stubApi({
    ...routes([{ ...guardian, verified: true }]),
    'POST /guardians/g1/account': () => [200, { temporaryPassword: 'mat khau tam cua phu huynh' }],
  });
  renderWithQuery(<StudentDetailView id="s1" canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cấp tài khoản cho Mẹ An' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cấp tài khoản' }));
  expect(await screen.findByText('mat khau tam cua phu huynh')).toBeDefined();
});

test('shows the sign-in QR and code', async () => {
  stubApi({
    ...routes([]),
    'POST /students/s1/sign-in-code': () => [
      200,
      {
        code: 'ABCDE-FGHJK',
        qrDataUrl: 'data:image/png;base64,AA',
        expiresAt: '2030-01-01T00:00:00Z',
      },
    ],
  });
  renderWithQuery(<StudentDetailView id="s1" canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Tạo mã đăng nhập' }));
  expect(await screen.findByText('ABCDE-FGHJK')).toBeDefined();
  expect(screen.getByRole('img', { name: 'Mã QR đăng nhập của Bé An' })).toBeDefined();
});

test('offers no changes to someone who may only read', async () => {
  stubApi(routes());
  renderWithQuery(<StudentDetailView id="s1" canManage={false} />);
  await screen.findByText('Mẹ An');
  expect(screen.queryByRole('button', { name: /Xác minh|Sửa|Thêm|Tạo mã|Gỡ/ })).toBeNull();
});

test('asks before reusing a guardian record with another name', async () => {
  const sent: unknown[] = [];
  stubApi({
    ...routes([]),
    'POST /students/s1/guardians': (body) => {
      sent.push(body);
      return (body as { useExisting?: boolean }).useExisting
        ? [201, student()]
        : [409, failure('GUARDIAN_EXISTS', 'Số điện thoại này đã có hồ sơ phụ huynh.')];
    },
  });
  renderWithQuery(<StudentDetailView id="s1" canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm phụ huynh' }));
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.change(screen.getByLabelText('Tên phụ huynh'), { target: { value: 'Mẹ An' } });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Đúng người này, dùng hồ sơ đã có' }));
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ useExisting: true, phone: '0912345678' });
});

test('names the existing account before giving it parent access', async () => {
  const sent: unknown[] = [];
  stubApi({
    ...routes([{ ...guardian, verified: true }]),
    'POST /guardians/g1/account': (body) => {
      sent.push(body);
      return (body as { attachExisting?: boolean }).attachExisting
        ? [200, { temporaryPassword: null }]
        : [409, failure('ATTACH_CONFIRM', 'Đã có tài khoản.', [{ accountName: 'Thầy Bình' }])];
    },
  });
  renderWithQuery(<StudentDetailView id="s1" canManage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cấp tài khoản cho Mẹ An' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cấp tài khoản' }));
  expect((await screen.findByRole('dialog')).textContent).toBeDefined();
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm quyền cho Thầy Bình' }));
  await expect.poll(() => sent.length).toBe(2);
});
