import { fireEvent, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { SegmentsSection } from './growth-panels';
import { RoutingRulesSection } from './routing-rules';

const B1 = '11111111-1111-4111-8111-111111111111';
const B2 = '22222222-2222-4222-8222-222222222222';
const U1 = '33333333-3333-4333-8333-333333333333';
const U2 = '44444444-4444-4444-8444-444444444444';
const branches = {
  items: [
    { id: B1, code: 'B1', name: 'Cơ sở Bắc', address: null, active: true, version: 1 },
    { id: B2, code: 'B2', name: 'Cơ sở Nam', address: null, active: true, version: 1 },
  ],
  page: 1,
  pageSize: 100,
  total: 2,
};
const rule = {
  id: 'r1',
  branchName: 'Cơ sở Bắc',
  source: 'FACEBOOK',
  program: null,
  assigneeName: 'Cô Hoa',
};

test('CRM-05: adds a lead rule for the chosen branch, source and officer', async () => {
  const sent: unknown[] = [];
  const asked: string[] = [];
  stubApi({
    'GET /branches': () => [200, branches],
    'GET /lead-routing-rules': () => [200, { items: [] }],
    'GET /leads/assignees': () => {
      asked.push('assignees');
      return [200, { items: [{ id: U1, name: 'Cô Hoa' }] }];
    },
    'POST /lead-routing-rules': (body) => {
      sent.push(body);
      return [200, { items: [rule] }];
    },
  });
  renderWithQuery(<RoutingRulesSection />);
  const form = screen.getByRole('region', { name: 'Luật phân lead' });
  expect(await within(form).findByRole('option', { name: 'Cô Hoa' })).toBeDefined();
  fireEvent.change(within(form).getByLabelText('Nguồn'), { target: { value: 'FACEBOOK' } });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm luật' }));
  await vi.waitFor(() =>
    expect(sent).toEqual([{ branchId: B1, source: 'FACEBOOK', assigneeId: U1 }]),
  );
  expect(await screen.findByText(/Cơ sở Bắc · .* · Mọi chương trình → Cô Hoa/)).toBeDefined();
  expect(asked.length).toBeGreaterThan(0);
});

test('CRM-05: offers the officers of the branch picked, and sends a program rule', async () => {
  const sent: unknown[] = [];
  const calls = stubApi({
    'GET /branches': () => [200, branches],
    'GET /lead-routing-rules': () => [200, { items: [] }],
    'GET /leads/assignees': () => [200, { items: [{ id: U2, name: 'Thầy Minh' }] }],
    'POST /lead-routing-rules': (body) => {
      sent.push(body);
      return [200, { items: [] }];
    },
  });
  renderWithQuery(<RoutingRulesSection />);
  const branch = await screen.findByLabelText('Cơ sở');
  await screen.findByRole('option', { name: 'Cơ sở Nam' });
  fireEvent.change(branch, { target: { value: B2 } });
  await vi.waitFor(() => expect(calls()).toContain(`GET /leads/assignees?branchId=${B2}`));
  await screen.findByRole('option', { name: 'Thầy Minh' });
  fireEvent.change(screen.getByLabelText('Chương trình chứa'), {
    target: { value: 'Robotics' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm luật' }));
  await vi.waitFor(() =>
    expect(sent).toEqual([{ branchId: B2, program: 'Robotics', assigneeId: U2 }]),
  );
});

test('CRM-05: removes a rule, and shows why a rule was refused', async () => {
  const removed: string[] = [];
  stubApi({
    'GET /branches': () => [200, branches],
    'GET /lead-routing-rules': () => [200, { items: [rule] }],
    'GET /leads/assignees': () => [200, { items: [{ id: U1, name: 'Cô Hoa' }] }],
    'POST /lead-routing-rules': () => [
      400,
      failure('VALIDATION_FAILED', 'Chọn nguồn hoặc chương trình'),
    ],
    'POST /lead-routing-rules/r1/remove': () => {
      removed.push('r1');
      return [200, { items: [] }];
    },
  });
  renderWithQuery(<RoutingRulesSection />);
  await screen.findByRole('option', { name: 'Cô Hoa' });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm luật' }));
  expect(await screen.findByText('Chọn nguồn hoặc chương trình')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ luật' }));
  await vi.waitFor(() => expect(removed).toEqual(['r1']));
  await vi.waitFor(() => expect(screen.queryByText(/→ Cô Hoa/)).toBeNull());
});

test('CRM-14: lists open leads by age, program, area and tag', async () => {
  stubApi({
    'GET /lead-segments': () => [
      200,
      {
        items: [
          { dimension: 'Tuổi', value: '6–8', leads: 3 },
          { dimension: 'Chương trình', value: 'Robotics', leads: 2 },
          { dimension: 'Khu vực', value: 'Cơ sở Bắc', leads: 4 },
          { dimension: 'Thẻ', value: 'vip', leads: 1 },
        ],
      },
    ],
  });
  renderWithQuery(<SegmentsSection />);
  expect(await screen.findByText('Tuổi · 6–8: 3')).toBeDefined();
  expect(screen.getByText('Chương trình · Robotics: 2')).toBeDefined();
  expect(screen.getByText('Khu vực · Cơ sở Bắc: 4')).toBeDefined();
  expect(screen.getByText('Thẻ · vip: 1')).toBeDefined();
});

test('CRM-14: says so when there is no open lead', async () => {
  stubApi({ 'GET /lead-segments': () => [200, { items: [] }] });
  renderWithQuery(<SegmentsSection />);
  expect(await screen.findByText('Chưa có lead.')).toBeDefined();
});
