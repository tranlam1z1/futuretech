import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderWithQuery, stubApi } from '../../test/render';
import { ConsentCard } from './consent-card';

const state = (granted: boolean, history: object[] = []) => ({
  purpose: 'PUBLIC_MEDIA',
  granted,
  history,
});

test('a parent gives consent with one press, and sees it held', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /me/children/1/consents': () => [200, state(false)],
    'PUT /me/children/1/consents/public-media': (body) => {
      sent.push(body);
      return [200, state(true)];
    },
  });
  renderWithQuery(<ConsentCard base="/me/children/1" />);
  expect(await screen.findByText(/Chưa đồng ý/)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Đồng ý đăng ảnh' }));
  await vi.waitFor(() => expect(screen.getByText(/Đã đồng ý/)).toBeDefined());
  expect(sent).toEqual([{ granted: true }]);
  expect(screen.getByRole('button', { name: 'Rút lại đồng ý' })).toBeDefined();
});

test('staff must name the form, and see who recorded what', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /students/1/consents': () => [
      200,
      state(true, [
        {
          granted: true,
          source: 'PARENT_PORTAL',
          note: null,
          recordedBy: 'Mẹ An',
          at: '2026-12-17T03:00:00.000Z',
        },
      ]),
    ],
    'PUT /students/1/consents/public-media': (body) => {
      sent.push(body);
      return [200, state(false)];
    },
  });
  renderWithQuery(<ConsentCard base="/students/1" staff={{ canManage: true }} />);
  expect(await screen.findByText(/Phụ huynh, trên cổng \(Mẹ An\)/)).toBeDefined();
  fireEvent.change(screen.getByLabelText(/Căn cứ/), { target: { value: 'Đơn rút số 3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Rút lại đồng ý' }));
  await vi.waitFor(() => expect(sent).toEqual([{ granted: false, note: 'Đơn rút số 3' }]));
});

test('staff who only read cannot change it', async () => {
  stubApi({ 'GET /students/1/consents': () => [200, state(false)] });
  renderWithQuery(<ConsentCard base="/students/1" staff={{ canManage: false }} />);
  expect(await screen.findByText(/Chưa đồng ý/)).toBeDefined();
  expect(screen.queryByRole('button')).toBeNull();
});
