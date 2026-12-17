import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { DeveloperPanel } from '../learning/learning-panels';

const K1 = '55555555-5555-4555-8555-555555555555';
const W1 = '66666666-6666-4666-8666-666666666666';
const settings = (revoked = false, active = true) => ({
  keys: [
    {
      id: K1,
      name: 'Zapier',
      createdAt: '2026-12-01T00:00:00.000Z',
      revokedAt: revoked ? '2026-12-02T00:00:00.000Z' : null,
    },
  ],
  webhooks: [{ id: W1, url: 'https://hooks.example.test/a', active, lastError: 'HTTP 500' }],
});

test('CRM-46: creates an API key and shows its secret once', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /developer': () => [200, { keys: [], webhooks: [] }],
    'POST /developer/keys': (body) => {
      sent.push(body);
      return [201, { secret: 'ftk_secret_1' }];
    },
  });
  renderWithQuery(<DeveloperPanel />);
  fireEvent.change(screen.getByLabelText('Tên API key'), { target: { value: 'Zapier' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo key' }));
  expect(await screen.findByText('ftk_secret_1')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toMatch(/chỉ hiện một lần/);
  expect(sent).toEqual([{ name: 'Zapier' }]);
});

test('CRM-46: adds a webhook, and shows the refusal of a non-https address', async () => {
  stubApi({
    'GET /developer': () => [200, { keys: [], webhooks: [] }],
    'POST /developer/webhooks': () => [
      400,
      failure('VALIDATION_FAILED', 'Chỉ nhận địa chỉ https://'),
    ],
  });
  renderWithQuery(<DeveloperPanel />);
  fireEvent.change(screen.getByLabelText('Địa chỉ nhận webhook (https)'), {
    target: { value: 'http://10.0.0.1/hook' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm webhook' }));
  expect(await screen.findByText('Chỉ nhận địa chỉ https://')).toBeTruthy();
});

test('CRM-46: revokes a key, turns a webhook off, and shows its last error', async () => {
  const calls = stubApi({
    'GET /developer': () => [200, settings()],
    [`POST /developer/keys/${K1}/revoke`]: () => [200, settings(true)],
    [`POST /developer/webhooks/${W1}/toggle`]: () => [200, settings(true, false)],
  });
  renderWithQuery(<DeveloperPanel />);
  expect(await screen.findByText('Lỗi: HTTP 500')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Thu hồi Zapier' }));
  expect(await screen.findByText('đã thu hồi')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tắt' }));
  expect(await screen.findByRole('button', { name: 'Bật' })).toBeTruthy();
  await waitFor(() =>
    expect(calls()).toEqual(
      expect.arrayContaining([
        `POST /developer/keys/${K1}/revoke`,
        `POST /developer/webhooks/${W1}/toggle`,
      ]),
    ),
  );
});
