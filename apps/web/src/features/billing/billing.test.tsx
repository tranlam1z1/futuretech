import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ContractsPanel, evenSchedule } from './contracts-panel';
import { PricingPanel } from './pricing-panel';
import { ReceivablesPanel } from './receivables-panel';

beforeEach(() => vi.clearAllMocks());

const row = (extra: object = {}) => ({
  id: 'r1',
  contractId: 'c1',
  contractNumber: 7,
  studentName: 'Bé An',
  className: 'Lớp 1',
  branchId: 'b1',
  seq: 1,
  dueDate: '2026-12-01',
  amount: 1_000_000,
  paid: 0,
  status: 'OVERDUE',
  ...extra,
});
const list = (items: object[], total = items.length) => ({
  items,
  page: 1,
  pageSize: 20,
  total,
  outstanding: 1_000_000,
  overdue: 1_000_000,
});
const report = {
  period: { from: '2026-11-18', to: '2026-12-17' },
  totals: { contracted: 0, collected: 0, refunded: 0, outstanding: 0, overdue: 0 },
  byBranch: [],
  byCourse: [],
};

test('splits a total into instalments that add up exactly', () => {
  const s = evenSchedule(1_000_000, 3, '2026-12-20');
  expect(s.map((i) => i.amount)).toEqual([333_334, 333_333, 333_333]);
  expect(s.reduce((a, i) => a + i.amount, 0)).toBe(1_000_000);
  expect(s.map((i) => i.dueDate)).toEqual(['2026-12-20', '2027-01-20', '2027-02-20']);
  expect(evenSchedule(0, 3, '2026-12-20')).toEqual([]);
  expect(evenSchedule(3, 3, '2027-01-31').map((i) => i.dueDate)).toEqual([
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
  ]);
  expect(evenSchedule(3, 3, '')).toEqual([]);
});

test('a retried receipt reuses its key, so it cannot be recorded twice', async () => {
  const keys: string[] = [];
  let attempt = 0;
  stubApi({
    'GET /receivables': () => [200, list([row()])],
    'GET /reports/finance': () => [200, report],
    'POST /receivables/r1/payments': (body) => {
      keys.push((body as { idempotencyKey: string }).idempotencyKey);
      attempt += 1;
      return attempt === 1
        ? [409, failure('OVERPAYMENT', 'Chỉ còn phải thu 500000 đồng ở đợt này')]
        : [
            200,
            {
              id: 'p1',
              number: 1,
              kind: 'PAYMENT',
              amount: 1_000_000,
              method: 'CASH',
              reference: null,
              reason: null,
              receivedAt: '2026-12-16T00:00:00.000Z',
              receivableId: 'r1',
              duplicate: false,
            },
          ];
    },
  });
  renderWithQuery(<ReceivablesPanel canManage canRefund={false} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Ghi thu' }));
  // The dialog's own submit button is the last one named "Ghi thu".
  const submit = () => screen.getAllByRole('button', { name: 'Ghi thu' }).at(-1)!;
  fireEvent.click(submit());
  expect(await screen.findByText('Chỉ còn phải thu 500000 đồng ở đợt này')).toBeTruthy();
  fireEvent.click(submit());
  await waitFor(() => expect(keys).toHaveLength(2));
  expect(keys[0]).toBe(keys[1]);
});

test('shows refund only to those who may refund, and marks overdue', async () => {
  stubApi({
    'GET /receivables': () => [200, list([row({ paid: 400_000, status: 'OVERDUE' })])],
    'GET /reports/finance': () => [200, report],
  });
  const first = renderWithQuery(<ReceivablesPanel canManage canRefund={false} />);
  expect(await screen.findByText('Quá hạn', { selector: 'td' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Hoàn phí' })).toBeNull();
  first.unmount();
  renderWithQuery(<ReceivablesPanel canManage canRefund />);
  expect(await screen.findByRole('button', { name: 'Hoàn phí' })).toBeTruthy();
});

test('pricing shows empty states and hides discount creation without an organisation grant', async () => {
  stubApi({
    'GET /fee-plans': () => [200, { items: [] }],
    'GET /discounts': () => [200, { items: [] }],
  });
  renderWithQuery(<PricingPanel canAll={false} canManage />);
  expect(await screen.findByText('Chưa có bảng giá')).toBeTruthy();
  expect(await screen.findByText('Chưa có ưu đãi')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Thêm ưu đãi' })).toBeNull();
});

test('breaks the finance report down by branch and course for the chosen period', async () => {
  const money = (name: string) => ({
    id: name,
    name,
    contracted: 3_000_000,
    collected: 2_000_000,
    refunded: 0,
    outstanding: 1_000_000,
    overdue: 0,
  });
  const filled = { ...report, byBranch: [money('Cơ sở 1')], byCourse: [money('Scratch')] };
  let asked = 0;
  const calls = stubApi({
    'GET /receivables': () => [200, list([])],
    'GET /reports/finance': () => [200, (asked += 1) === 1 ? report : filled],
  });
  renderWithQuery(<ReceivablesPanel canManage={false} canRefund={false} />);
  expect(await screen.findByText('Chưa có giao dịch trong kỳ')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-01' } });
  expect(await screen.findByRole('cell', { name: 'Cơ sở 1' })).toBeTruthy();
  expect(screen.getByRole('cell', { name: 'Scratch' })).toBeTruthy();
  expect(calls()).toContain('GET /reports/finance?from=2026-11-01');
});

test('offers no create or edit button to someone who may only read prices and contracts', async () => {
  stubApi({
    'GET /fee-plans': () => [200, { items: [] }],
    'GET /discounts': () => [200, { items: [] }],
    'GET /contracts': () => [200, { items: [], page: 1, pageSize: 20, total: 0 }],
  });
  renderWithQuery(
    <>
      <PricingPanel canAll={false} canManage={false} />
      <ContractsPanel canManage={false} />
    </>,
  );
  expect(await screen.findByText('Chưa có hợp đồng')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Thêm gói' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Lập hợp đồng' })).toBeNull();
});

test('turns the page of the debt list and goes back to page 1 when the filter changes', async () => {
  const calls = stubApi({
    'GET /receivables': () => [200, list([row()], 45)],
    'GET /reports/finance': () => [200, report],
  });
  renderWithQuery(<ReceivablesPanel canManage={false} canRefund={false} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Trang sau' }));
  await waitFor(() => expect(calls()).toContain('GET /receivables?page=2'));
  fireEvent.change(screen.getByLabelText('Lọc theo trạng thái'), { target: { value: 'OVERDUE' } });
  await waitFor(() => expect(calls()).toContain('GET /receivables?page=1&status=OVERDUE'));
});

test('searches debt and contracts from page 1, and says when nothing matches', async () => {
  const calls = stubApi({
    'GET /receivables': () => [200, list([row()], 45)],
    'GET /reports/finance': () => [200, report],
    'GET /contracts': () => [200, { items: [], page: 1, pageSize: 20, total: 0 }],
  });
  const debt = renderWithQuery(<ReceivablesPanel canManage={false} canRefund={false} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Trang sau' }));
  fireEvent.change(screen.getByLabelText('Tìm công nợ'), { target: { value: 'Bé An' } });
  await waitFor(() => expect(calls()).toContain('GET /receivables?page=1&search=B%C3%A9%20An'));
  debt.unmount();
  renderWithQuery(<ContractsPanel canManage={false} />);
  fireEvent.change(await screen.findByLabelText('Tìm hợp đồng'), { target: { value: '7' } });
  await waitFor(() => expect(calls()).toContain('GET /contracts?page=1&search=7'));
  expect(await screen.findByText('Không tìm thấy hợp đồng phù hợp')).toBeTruthy();
});
