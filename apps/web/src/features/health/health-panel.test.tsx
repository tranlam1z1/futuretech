import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { HealthPanel } from './health-panel';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Test-only stub of the network; the real API is covered by Playwright.
function renderWith(respond: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(respond));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HealthPanel />
    </QueryClientProvider>,
  );
}

test('lists each dependency when the API is ready', async () => {
  renderWith(async () =>
    Response.json({ status: 'ok', checks: { database: 'up', redis: 'up', storage: 'up' } }),
  );
  expect(await screen.findByText('Cơ sở dữ liệu')).toBeDefined();
  expect(screen.getAllByText('Hoạt động')).toHaveLength(3);
});

test('shows the API message and a retry button on failure', async () => {
  renderWith(async () =>
    Response.json(
      {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Dịch vụ tạm thời không sẵn sàng',
        requestId: 'r',
        details: [],
      },
      { status: 503 },
    ),
  );
  expect(await screen.findByText('Dịch vụ tạm thời không sẵn sàng')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Thử lại' })).toBeDefined();
});

test('explains a network failure in plain language', async () => {
  renderWith(async () => {
    throw new TypeError('Failed to fetch');
  });
  expect(await screen.findByText('Không kết nối được máy chủ')).toBeDefined();
});

test('does not show validation internals for an unexpected response', async () => {
  renderWith(async () => Response.json({ status: 'weird' }));
  expect(await screen.findByText('Máy chủ trả về dữ liệu không hợp lệ')).toBeDefined();
});
