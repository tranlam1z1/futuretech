import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ImportsPanel } from './imports-panel';
import { ClassProgress, ProgressReport } from './progress-report';

beforeEach(() => vi.clearAllMocks());

const branch = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'B1',
  name: 'Cơ sở Bắc',
  address: null,
  active: true,
  version: 1,
};
const result = (extra: object = {}) => ({
  jobId: null,
  committed: false,
  rows: 2,
  created: 1,
  existing: 0,
  errors: 1,
  items: [
    { line: 2, externalId: 'A1', status: 'CREATE' },
    { line: 3, externalId: 'A2', status: 'ERROR', message: 'Ngày sinh không hợp lệ' },
  ],
  ...extra,
});

async function chooseFile() {
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(await screen.findByLabelText('Cơ sở'), { target: { value: branch.id } });
  fireEvent.change(screen.getByLabelText('Tệp CSV'), {
    target: { files: [new File(['ma_ngoai\nA1'], 'hv.csv', { type: 'text/csv' })] },
  });
}

test('dry run lists the wrong rows and says nothing was written', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /branches': () => [200, { items: [branch], total: 1, page: 1, pageSize: 100 }],
    'GET /imports': () => [200, { items: [] }],
    'POST /imports/students': (body) => {
      sent.push(body);
      return [200, result()];
    },
  });
  renderWithQuery(<ImportsPanel />);
  await chooseFile();
  fireEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
  expect(await screen.findByText(/Chưa ghi gì: 1 dòng lỗi/)).toBeTruthy();
  expect(screen.getByText('Ngày sinh không hợp lệ')).toBeTruthy();
  expect(sent[0]).toMatchObject({ source: 'pse', branchId: branch.id, commit: false });
});

test('a real import reports what was created', async () => {
  stubApi({
    'GET /branches': () => [200, { items: [branch], total: 1, page: 1, pageSize: 100 }],
    'GET /imports': () => [200, { items: [] }],
    'POST /imports/students': () => [
      200,
      result({ committed: true, jobId: 'j1', errors: 0, created: 2, items: [] }),
    ],
  });
  renderWithQuery(<ImportsPanel />);
  await chooseFile();
  fireEvent.click(screen.getByRole('button', { name: 'Nhập thật' }));
  expect(await screen.findByText(/Đã nhập: tạo 2/)).toBeTruthy();
});

test('shows the API message when the file is refused', async () => {
  stubApi({
    'GET /branches': () => [200, { items: [branch], total: 1, page: 1, pageSize: 100 }],
    'GET /imports': () => [200, { items: [] }],
    'POST /imports/students': () => [400, failure('INVALID_FILE', 'Thiếu cột: ma_ngoai')],
  });
  renderWithQuery(<ImportsPanel />);
  await chooseFile();
  fireEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
  expect(await screen.findByText('Thiếu cột: ma_ngoai')).toBeTruthy();
});

test('progress shows a dash, not zero, where there is no data', async () => {
  stubApi({
    'GET /reports/progress': () => [
      200,
      {
        items: [
          {
            classId: 'c1',
            className: 'Lớp mới',
            courseName: 'Cấp 1',
            students: 0,
            sessionsHeld: 0,
            assignments: 0,
            attendanceRate: null,
            learnedHours: 0,
            completionRate: null,
            averageScore: 82.5,
          },
        ],
      },
    ],
  });
  renderWithQuery(<ProgressReport />);
  expect(await screen.findByText('Lớp mới')).toBeTruthy();
  expect(screen.getAllByText('—')).toHaveLength(2);
  expect(screen.getByText('82.5%')).toBeTruthy();
});

test('class progress shows an empty class and an API error', async () => {
  stubApi({
    'GET /classes/c1/progress': () => [
      200,
      { classId: 'c1', className: 'Lớp trống', sessionsHeld: 0, assignments: 0, students: [] },
    ],
    'GET /classes/c2/progress': () => [404, failure('NOT_FOUND', 'Không tìm thấy dữ liệu')],
  });
  const first = renderWithQuery(<ClassProgress classId="c1" />);
  expect(await screen.findByText('Lớp chưa có học viên')).toBeTruthy();
  first.unmount();
  renderWithQuery(<ClassProgress classId="c2" />);
  await waitFor(() => expect(screen.getByText('Không tìm thấy dữ liệu')).toBeTruthy());
});

type Reply = [status: number, body: unknown];
const ready = () => ({
  'GET /branches': (): Reply => [200, { items: [branch], total: 1, page: 1, pageSize: 100 }],
  'GET /imports': (): Reply => [200, { items: [] }],
});

test('CRM-46: an .xlsx file is turned into CSV by the server, then imported', async () => {
  const sent: unknown[] = [];
  stubApi({
    ...ready(),
    'POST /imports/xlsx': (body) => {
      sent.push(body);
      return [200, { text: 'ma_ngoai\nX1' }];
    },
    'POST /imports/students': (body) => {
      sent.push(body);
      return [200, result({ errors: 0, items: [] })];
    },
  });
  renderWithQuery(<ImportsPanel />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: branch.id } });
  fireEvent.change(screen.getByLabelText('Tệp CSV'), {
    target: { files: [new File(['PK'], 'hv.XLSX')] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
  expect(await screen.findByText(/Chạy thử: sẽ tạo 1/)).toBeTruthy();
  expect(sent[0]).toEqual({ data: btoa('PK') });
  expect(sent[1]).toMatchObject({ text: 'ma_ngoai\nX1', commit: false });
});

test('CRM-46: a Google Sheets link is read by the server instead of a file', async () => {
  const sent: unknown[] = [];
  const link = 'https://docs.google.com/spreadsheets/d/e/abc/pub?output=csv';
  stubApi({
    ...ready(),
    'POST /imports/sheet': (body) => {
      sent.push(body);
      return [200, { text: 'ma_ngoai\nG1' }];
    },
    'POST /imports/students': (body) => {
      sent.push(body);
      return [200, result({ errors: 0, items: [] })];
    },
  });
  renderWithQuery(<ImportsPanel />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: branch.id } });
  fireEvent.change(screen.getByLabelText('Hoặc liên kết CSV của Google Sheets'), {
    target: { value: link },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[0]).toEqual({ url: link });
  expect(sent[1]).toMatchObject({ text: 'ma_ngoai\nG1', branchId: branch.id });
});

test('CRM-46: the import buttons wait for a branch and a file', async () => {
  stubApi(ready());
  renderWithQuery(<ImportsPanel />);
  await screen.findByRole('option', { name: 'Cơ sở Bắc' });
  expect(screen.getByRole('button', { name: 'Chạy thử' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByRole('button', { name: 'Nhập thật' }).hasAttribute('disabled')).toBe(true);
});

test('CRM-46: exports students as a CSV download', async () => {
  const saved: string[] = [];
  // jsdom has no object URLs.
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => undefined;
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  stubApi({
    ...ready(),
    'GET /exports/students': () => [
      200,
      { filename: 'hoc-vien-2026-12-17.csv', count: 1, csv: 'ma\n1' },
    ],
  });
  renderWithQuery(<ImportsPanel />);
  fireEvent.click(screen.getByRole('button', { name: 'Xuất học viên (CSV)' }));
  await waitFor(() => expect(saved).toEqual(['hoc-vien-2026-12-17.csv']));
  click.mockRestore();
});
