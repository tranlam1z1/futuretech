import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ParentView } from './parent-view';
import { StudentEnter } from './student-enter';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
beforeEach(() => {
  replace.mockClear();
  window.history.replaceState(null, '', '/student/enter');
});

const child = (id: string, name: string) => ({
  id,
  code: `HV-00000${id}`,
  name,
  birthDate: '2016-05-20',
  school: null,
  grade: '4A',
  branchName: 'Cơ sở 1',
});

test('a parent switches between children', async () => {
  stubApi({
    'GET /me/children': () => [200, { items: [child('1', 'Bé An'), child('2', 'Bé Bình')] }],
    'GET /me/children/1/schedule': () => [200, { items: [] }],
    'GET /me/children/2/schedule': () => [200, { items: [] }],
  });
  renderWithQuery(<ParentView />);
  expect(await screen.findByRole('heading', { name: 'Bé An' })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Bé Bình' }));
  expect(screen.getByRole('heading', { name: 'Bé Bình' })).toBeDefined();
  expect(screen.getByText('20/05/2016')).toBeDefined();
});

test('a parent without a verified child is told what to do', async () => {
  stubApi({ 'GET /me/children': () => [200, { items: [] }] });
  renderWithQuery(<ParentView />);
  expect(await screen.findByText('Chưa có hồ sơ con')).toBeDefined();
});

test('a scanned code is filled in and sent only when the child presses the button', async () => {
  window.history.replaceState(null, '', '/student/enter#ABCDE-FGHJK');
  const sent: unknown[] = [];
  const calls = stubApi({
    'POST /auth/student': (body) => {
      sent.push(body);
      return [200, { nextStep: null }];
    },
  });
  renderWithQuery(<StudentEnter />);
  expect((await screen.findByLabelText<HTMLInputElement>('Mã của em')).value).toBe('ABCDE-FGHJK');
  expect(window.location.hash).toBe(''); // the code does not stay in the address bar
  expect(calls()).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Vào lớp' }));
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/student'));
  expect(sent).toEqual([{ code: 'ABCDE-FGHJK' }]);
});

test('a refused code is explained', async () => {
  stubApi({
    'POST /auth/student': () => [401, failure('INVALID_CODE', 'Mã không đúng hoặc đã hết hạn')],
  });
  renderWithQuery(<StudentEnter />);
  fireEvent.change(await screen.findByLabelText('Mã của em'), { target: { value: 'WRONG' } });
  fireEvent.click(screen.getByRole('button', { name: 'Vào lớp' }));
  expect((await screen.findByRole('alert')).textContent).toContain('hết hạn');
});
