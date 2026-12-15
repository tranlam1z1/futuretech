import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { CreateLeadDialog } from './create-lead-dialog';
import { ImportDialog } from './import-dialog';
import { LeadBoard } from './lead-board';
import { LeadView } from './lead-view';
import { StageControl } from './stage-control';
import { TasksPanel } from './tasks-panel';
import { TrialsPanel } from './trials-panel';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
beforeEach(() => vi.clearAllMocks());

const summary = (extra: object = {}) => ({
  id: 'l1',
  code: 'LD-000001',
  branchId: 'b1',
  parentName: 'Chị Lan',
  phone: '+84912345678',
  email: null,
  childName: 'Bé Nam',
  program: 'Robotics',
  source: 'WEBSITE',
  stage: 'NEW',
  assigneeId: 'u1',
  assigneeName: 'Cô Hoa',
  tags: [],
  version: 1,
  createdAt: '2027-01-04T03:00:00.000Z',
  ...extra,
});
const branches = {
  items: [{ id: 'b1', code: 'B1', name: 'Cơ sở Bắc', address: null, active: true, version: 1 }],
  page: 1,
  pageSize: 100,
  total: 1,
};

test('moves a lead to a step the pipeline allows, and offers no other', async () => {
  const sent: unknown[] = [];
  stubApi({
    'PUT /leads/l1/stage': (body) => {
      sent.push(body);
      return [200, {}];
    },
  });
  renderWithQuery(<StageControl lead={summary() as never} onDone={vi.fn()} />);
  const select = screen.getByLabelText('Chuyển bước') as HTMLSelectElement;
  expect([...select.options].map((o) => o.text)).toEqual(['Giữ nguyên', 'Đã liên hệ', 'Mất']);
  fireEvent.change(select, { target: { value: 'CONTACTED' } });
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ stage: 'CONTACTED', version: 1 });
});

test('asks why a lead is lost before moving it', async () => {
  const sent: unknown[] = [];
  stubApi({
    'PUT /leads/l1/stage': (body) => {
      sent.push(body);
      return [200, {}];
    },
  });
  renderWithQuery(
    <StageControl lead={summary({ stage: 'CONTACTED' }) as never} onDone={vi.fn()} />,
  );
  fireEvent.change(screen.getByLabelText('Chuyển bước'), { target: { value: 'LOST' } });
  expect(sent).toHaveLength(0);
  fireEvent.change(await screen.findByLabelText('Lý do mất lead'), { target: { value: 'PRICE' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận mất lead' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ stage: 'LOST', lostReason: 'PRICE', version: 1 });
});

test('says plainly when a move is refused', async () => {
  stubApi({
    'PUT /leads/l1/stage': () => [
      409,
      failure('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.'),
    ],
  });
  renderWithQuery(<StageControl lead={summary() as never} onDone={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Chuyển bước'), { target: { value: 'CONTACTED' } });
  expect((await screen.findByRole('alert')).textContent).toContain('người khác sửa');
});

test('shows one column per step with its leads', async () => {
  stubApi({
    'GET /branches': () => [200, branches],
    'GET /leads': () => [
      200,
      {
        items: [
          summary(),
          summary({ id: 'l2', parentName: 'Anh Minh', stage: 'CONTACTED', code: 'LD-000002' }),
        ],
        page: 1,
        pageSize: 100,
        total: 2,
      },
    ],
  });
  renderWithQuery(<LeadBoard canWork />);
  expect(await screen.findByRole('heading', { name: 'Lead mới (1)' })).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Đã liên hệ (1)' })).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Mất (0)' })).toBeDefined();
  expect(screen.getByRole('link', { name: /Chị Lan/ }).getAttribute('href')).toBe(
    '/staff/leads/l1',
  );
  expect(screen.getByRole('button', { name: 'Thêm lead' })).toBeDefined();
});

test('hides adding and importing from people who cannot work leads', async () => {
  stubApi({
    'GET /branches': () => [200, branches],
    'GET /leads': () => [200, { items: [], page: 1, pageSize: 100, total: 0 }],
  });
  renderWithQuery(<LeadBoard canWork={false} />);
  await screen.findByRole('heading', { name: 'Lead mới (0)' });
  expect(screen.queryByRole('button', { name: /Thêm lead|Nhập CSV/ })).toBeNull();
});

test('warns about a lead with the same phone and creates it only when asked', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /branches': () => [200, branches],
    'POST /leads': (body) => {
      sent.push(body);
      return (body as { allowDuplicate?: boolean }).allowDuplicate
        ? [201, summary()]
        : [
            409,
            failure('DUPLICATE_LEAD', 'Đã có hồ sơ', [
              { id: 'l9', code: 'LD-000009', parentName: 'Chị Lan', stage: 'CONTACTED' },
            ]),
          ];
    },
  });
  renderWithQuery(<CreateLeadDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: 'b1' } });
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo lead' }));
  expect(await screen.findByText(/LD-000009/)).toBeDefined();
  expect(sent).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Vẫn tạo lead mới' }));
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({ allowDuplicate: true, branchId: 'b1', phone: '0912345678' });
});

test('imports a CSV and reports what was created, skipped and wrong', async () => {
  const sent: { csv?: string }[] = [];
  stubApi({
    'GET /branches': () => [200, branches],
    'POST /leads/import': (body) => {
      sent.push(body as { csv?: string });
      return [200, { created: 2, duplicates: 1, problems: [] }];
    },
  });
  renderWithQuery(<ImportDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: 'b1' } });
  const file = new File(['parentName,phone\nA,0912345678'], 'lead.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText('Tệp CSV'), { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: 'Nhập lead' }));
  expect(await screen.findByText('Đã tạo 2 lead, bỏ qua 1 lead trùng')).toBeDefined();
  expect(sent[0]?.csv).toContain('0912345678');
});

test('lists the rows that stopped an import', async () => {
  stubApi({
    'GET /branches': () => [200, branches],
    'POST /leads/import': () => [
      200,
      { created: 0, duplicates: 0, problems: [{ line: 3, message: 'Thiếu tên phụ huynh' }] },
    ],
  });
  renderWithQuery(<ImportDialog onClose={vi.fn()} onSaved={vi.fn()} />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: 'b1' } });
  fireEvent.change(screen.getByLabelText('Tệp CSV'), {
    target: { files: [new File(['x'], 'a.csv')] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Nhập lead' }));
  expect(await screen.findByText('Dòng 3: Thiếu tên phụ huynh')).toBeDefined();
});

const detail = (extra: object = {}) => ({
  ...summary({ stage: 'CONTACTED' }),
  childBirthDate: '2018-03-04',
  note: null,
  utm: { source: 'google', medium: 'cpc', campaign: 'he-2027', content: null, term: null },
  consent: true,
  lostReason: null,
  lostNote: null,
  studentId: null,
  mergedIntoId: null,
  duplicates: [{ id: 'l9', code: 'LD-000009', parentName: 'Chị Lan (trùng)', stage: 'NEW' }],
  events: [
    {
      id: 'e2',
      kind: 'CALL',
      body: 'Gọi lần 1',
      data: null,
      actorName: 'Cô Hoa',
      createdAt: '2027-01-05T03:00:00.000Z',
    },
    {
      id: 'e1',
      kind: 'CREATED',
      body: null,
      data: { source: 'WEBSITE' },
      actorName: null,
      createdAt: '2027-01-04T03:00:00.000Z',
    },
  ],
  trials: [],
  tasks: [],
  canWork: true,
  canAssign: false,
  ...extra,
});

test('shows a lead with its timeline, source and the people with the same phone', async () => {
  stubApi({ 'GET /leads/l1': () => [200, detail()] });
  renderWithQuery(<LeadView id="l1" />);
  expect(await screen.findByRole('heading', { name: /Chị Lan/ })).toBeDefined();
  expect(screen.getByText('Gọi lần 1')).toBeDefined();
  expect(screen.getByText(/google \/ cpc \/ he-2027/)).toBeDefined();
  expect(screen.getByRole('link', { name: /LD-000009/ }).getAttribute('href')).toBe(
    '/staff/leads/l9',
  );
});

test('adds a call note to the timeline', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /leads/l1': () => [200, detail()],
    'POST /leads/l1/events': (body) => {
      sent.push(body);
      return [201, { id: 'e3' }];
    },
  });
  renderWithQuery(<LeadView id="l1" />);
  await screen.findByRole('heading', { name: /Chị Lan/ });
  fireEvent.change(screen.getByLabelText('Loại'), { target: { value: 'CALL' } });
  fireEvent.change(screen.getByLabelText('Nội dung'), { target: { value: 'Hẹn gọi lại thứ ba' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ghi vào dòng thời gian' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ kind: 'CALL', body: 'Hẹn gọi lại thứ ba' });
});

test('lets only people who may assign change the owner, and only people who may work add notes', async () => {
  stubApi({ 'GET /leads/l1': () => [200, detail({ canWork: false, canAssign: false })] });
  renderWithQuery(<LeadView id="l1" />);
  await screen.findByRole('heading', { name: /Chị Lan/ });
  expect(screen.queryByRole('button', { name: 'Ghi vào dòng thời gian' })).toBeNull();
  expect(screen.queryByLabelText('Người phụ trách')).toBeNull();
  expect(screen.queryByLabelText('Chuyển bước')).toBeNull();
});

const trial = (extra: object = {}) => ({
  id: 't1',
  leadId: 'l1',
  leadCode: 'LD-000001',
  parentName: 'Chị Lan',
  sessionId: 's1',
  className: 'Robot sáng',
  startsAt: '2027-01-04T03:00:00.000Z',
  endsAt: '2027-01-04T04:00:00.000Z',
  status: 'SCHEDULED',
  result: null,
  version: 1,
  ...extra,
});

test('records how a trial went', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /trials': () => [200, { items: [trial()] }],
    'PUT /trials/t1': (body) => {
      sent.push(body);
      return [200, trial({ status: 'ATTENDED' })];
    },
  });
  renderWithQuery(<TrialsPanel canWork />);
  expect(await screen.findByText('Robot sáng')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Ghi kết quả Chị Lan' }));
  fireEvent.change(await screen.findByLabelText('Kết quả'), { target: { value: 'ATTENDED' } });
  fireEvent.change(screen.getByLabelText('Nhận xét'), { target: { value: 'Rất hứng thú' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu kết quả' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ status: 'ATTENDED', result: 'Rất hứng thú', version: 1 });
});

const task = (extra: object = {}) => ({
  id: 'k1',
  leadId: 'l1',
  leadCode: 'LD-000001',
  parentName: 'Chị Lan',
  assigneeId: 'u1',
  assigneeName: 'Cô Hoa',
  title: 'Gọi lại phụ huynh',
  dueAt: '2020-01-04T03:00:00.000Z',
  doneAt: null,
  version: 1,
  ...extra,
});

test('lists my tasks, marks late ones, and finishes one', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /tasks': () => [200, { items: [task()] }],
    'PUT /tasks/k1/done': (body) => {
      sent.push(body);
      return [200, task({ doneAt: '2027-01-05T00:00:00.000Z' })];
    },
  });
  renderWithQuery(<TasksPanel />);
  const row = (await screen.findByText('Gọi lại phụ huynh')).closest('li')!;
  expect(within(row).getByText('Quá hạn')).toBeDefined();
  fireEvent.click(within(row).getByRole('button', { name: 'Xong: Gọi lại phụ huynh' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ done: true, version: 1 });
});

test('says so when there is nothing to do', async () => {
  stubApi({ 'GET /tasks': () => [200, { items: [] }] });
  renderWithQuery(<TasksPanel />);
  expect(await screen.findByText('Không có việc cần làm')).toBeDefined();
});
