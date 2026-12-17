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
