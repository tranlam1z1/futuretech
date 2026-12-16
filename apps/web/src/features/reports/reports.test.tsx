import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ExecutiveDashboard } from './dashboard';

beforeEach(() => vi.clearAllMocks());

const period = { from: '2026-11-18', to: '2026-12-17' };
const summary = (extra: object = {}) => ({
  period,
  leads: { total: 0, enrolled: 0, lost: 0, conversionRate: null },
  funnel: [{ stage: 'NEW', count: 0 }],
  byBranch: [],
  capacity: { classes: 0, seats: 0, enrolled: 0, fillRate: null },
  renewal: { base: 0, renewed: 0, rate: null },
  revenue: null,
  ...extra,
});
const branchPage = { items: [], total: 0, page: 1, pageSize: 100 };

test('empty data reads N/A and revenue says there is no data, never 0', async () => {
  stubApi({
    'GET /branches': () => [200, branchPage],
    'GET /reports/dashboard': () => [200, summary()],
    'GET /reports/consultants': () => [200, { period, items: [] }],
    'GET /reports/channels': () => [200, { period, bySource: [], byCampaign: [] }],
  });
  renderWithQuery(<ExecutiveDashboard />);
  expect(await screen.findByText('Tỷ lệ chuyển đổi')).toBeTruthy();
  expect(screen.getAllByText('N/A')).toHaveLength(3);
  expect(screen.queryByText('0%')).toBeNull();
  expect(screen.getByText('Chưa có dữ liệu')).toBeTruthy();
  expect(screen.getAllByText('Chưa có lead trong kỳ')).toHaveLength(2);
});

test('sends the chosen period and branch', async () => {
  const seen = stubApi({
    'GET /branches': () => [
      200,
      {
        ...branchPage,
        items: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            code: 'B1',
            name: 'Cơ sở Bắc',
            address: null,
            active: true,
            version: 1,
          },
        ],
      },
    ],
    'GET /reports/dashboard': () => [200, summary()],
    'GET /reports/consultants': () => [200, { period, items: [] }],
    'GET /reports/channels': () => [200, { period, bySource: [], byCampaign: [] }],
  });
  renderWithQuery(<ExecutiveDashboard />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-12-01' } });
  fireEvent.change(screen.getByLabelText('Cơ sở'), {
    target: { value: '11111111-1111-4111-8111-111111111111' },
  });
  await screen.findByText('Tỷ lệ chuyển đổi');
  await vi.waitFor(() =>
    expect(seen()).toContain(
      'GET /reports/dashboard?from=2026-12-01&branchId=11111111-1111-4111-8111-111111111111',
    ),
  );
});

test('shows rates and the people table when there is data', async () => {
  stubApi({
    'GET /branches': () => [200, branchPage],
    'GET /reports/dashboard': () => [
      200,
      summary({
        leads: { total: 6, enrolled: 2, lost: 1, conversionRate: 33.3 },
        capacity: { classes: 2, seats: 20, enrolled: 1, fillRate: 5 },
        revenue: { contracted: 5_000_000, collected: 2_000_000 },
      }),
    ],
    'GET /reports/consultants': () => [
      200,
      {
        period,
        items: [
          {
            userId: 'u1',
            name: 'Tư vấn A',
            leads: 4,
            calls: 2,
            enrolled: 2,
            conversionRate: 50,
            revenue: null,
          },
        ],
      },
    ],
    'GET /reports/channels': () => [200, { period, bySource: [], byCampaign: [] }],
  });
  renderWithQuery(<ExecutiveDashboard />);
  expect(await screen.findByText('33.3%')).toBeTruthy();
  expect(screen.getByText(/5\.000\.000/)).toBeTruthy();
  expect(screen.getByText(/2\.000\.000/)).toBeTruthy();
  expect(await screen.findByText('Tư vấn A')).toBeTruthy();
});

test('shows the API message when a report fails', async () => {
  stubApi({
    'GET /branches': () => [200, branchPage],
    'GET /reports/dashboard': () => [
      403,
      failure('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'),
    ],
    'GET /reports/consultants': () => [200, { period, items: [] }],
    'GET /reports/channels': () => [200, { period, bySource: [], byCampaign: [] }],
  });
  renderWithQuery(<ExecutiveDashboard />);
  expect(await screen.findByText('Bạn không có quyền thực hiện thao tác này')).toBeTruthy();
});
