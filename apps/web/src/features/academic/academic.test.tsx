import type { SessionItem } from '@futuretech/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { AttendanceSheet } from './attendance-sheet';
import { ClassView } from './class-view';
import { ScheduleList } from './schedule-list';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
beforeEach(() => vi.clearAllMocks());

const session = (extra: object = {}) => ({
  id: 's1',
  classId: 'c1',
  className: 'Robot sáng thứ hai',
  classCode: 'ROB-01',
  number: 1,
  startsAt: '2027-01-04T10:30:00.000Z', // 17:30 in Vietnam
  endsAt: '2027-01-04T12:00:00.000Z',
  roomId: 'r1',
  roomName: 'Phòng A',
  teacherId: 't1',
  teacherName: 'Thầy Bình',
  status: 'PLANNED' as SessionItem['status'],
  version: 1,
  lessonTitle: null,
  ...extra,
});

test('groups sessions by day in Vietnamese time and marks a cancelled one', () => {
  renderWithQuery(
    <ScheduleList
      sessions={[
        session(),
        session({
          id: 's2',
          startsAt: '2027-01-04T16:30:00.000Z',
          endsAt: '2027-01-04T18:00:00.000Z',
        }),
        session({ id: 's3', startsAt: '2027-01-05T10:30:00.000Z', status: 'CANCELLED' }),
      ]}
      href={(s) => `/teacher/sessions/${s.id}`}
    />,
  );
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
  expect(screen.getAllByText(/17:30/)).toHaveLength(2); // sessions 1 and 3
  // 16:30 UTC is 23:30 the same evening, not the next day.
  expect(screen.getByText(/23:30/)).toBeDefined();
  expect(screen.getByText('Đã hủy')).toBeDefined();
  expect(screen.getAllByRole('link')[0]!.getAttribute('href')).toBe('/teacher/sessions/s1');
});

test('shows an empty week plainly', () => {
  renderWithQuery(<ScheduleList sessions={[]} />);
  expect(screen.getByText('Không có buổi học nào')).toBeDefined();
});

const detail = (extra: object = {}) => ({
  ...session(),
  cancelReason: null,
  canRecord: true,
  canManage: false,
  roster: [
    {
      studentId: 'a',
      name: 'An',
      code: 'HV-000001',
      enrollmentId: 'e1',
      kind: 'REGULAR',
      status: null,
      history: [],
    },
    {
      studentId: 'b',
      name: 'Bình',
      code: 'HV-000002',
      enrollmentId: 'e2',
      kind: 'REGULAR',
      status: 'ABSENT_UNEXCUSED',
      history: [
        {
          from: null,
          to: 'ABSENT_UNEXCUSED',
          reason: null,
          at: '2027-01-04T11:00:00Z',
          byName: 'Thầy Bình',
        },
      ],
    },
    {
      studentId: 'c',
      name: 'Chi',
      code: 'HV-000003',
      enrollmentId: 'e3',
      kind: 'MAKEUP',
      status: 'EXPECTED',
      history: [],
    },
  ],
  ...extra,
});

test('takes attendance for the whole class in one save', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /sessions/s1': () => [200, detail()],
    'PUT /sessions/s1/attendance': (body) => {
      sent.push(body);
      return [200, detail()];
    },
  });
  renderWithQuery(<AttendanceSheet id="s1" />);
  const row = await screen.findByRole('group', { name: 'Điểm danh An' });
  fireEvent.click(within(row).getByRole('button', { name: 'Có mặt' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lưu điểm danh' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ records: [{ studentId: 'a', status: 'PRESENT' }] });
  expect(screen.getByText('Học bù')).toBeDefined();
});

test('asks for a reason before changing a status that was already saved', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /sessions/s1': () => [200, detail()],
    'PUT /sessions/s1/attendance': (body) => {
      sent.push(body);
      return [200, detail()];
    },
  });
  renderWithQuery(<AttendanceSheet id="s1" />);
  const row = await screen.findByRole('group', { name: 'Điểm danh Bình' });
  fireEvent.click(within(row).getByRole('button', { name: 'Đi muộn' }));
  expect(within(row).getByLabelText('Lý do sửa Bình')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu điểm danh' }));
  expect(await screen.findByText('Nhập lý do sửa cho Bình')).toBeDefined();
  expect(sent).toEqual([]);
  fireEvent.change(within(row).getByLabelText('Lý do sửa Bình'), {
    target: { value: 'Báo kẹt xe' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu điểm danh' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({
    records: [{ studentId: 'b', status: 'LATE', reason: 'Báo kẹt xe' }],
  });
});

test('is read-only when the session cannot take attendance', async () => {
  stubApi({ 'GET /sessions/s1': () => [200, detail({ canRecord: false, status: 'CANCELLED' })] });
  renderWithQuery(<AttendanceSheet id="s1" />);
  await screen.findByText('An');
  expect(screen.queryByRole('button', { name: 'Lưu điểm danh' })).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('Đã hủy');
});

test('explains a closed attendance window', async () => {
  stubApi({
    'GET /sessions/s1': () => [200, detail()],
    'PUT /sessions/s1/attendance': () => [
      403,
      failure('WINDOW_CLOSED', 'Đã quá thời hạn điểm danh, hãy nhờ bộ phận học vụ'),
    ],
  });
  renderWithQuery(<AttendanceSheet id="s1" />);
  const row = await screen.findByRole('group', { name: 'Điểm danh An' });
  fireEvent.click(within(row).getByRole('button', { name: 'Có mặt' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lưu điểm danh' }));
  expect((await screen.findByRole('alert')).textContent).toContain('quá thời hạn');
});

const klass = (extra: object = {}) => ({
  id: 'c1',
  code: 'ROB-01',
  name: 'Robot sáng thứ hai',
  branchId: 'b1',
  courseId: 'k1',
  courseName: 'Cấp 1',
  teacherName: 'Thầy Bình',
  capacity: 10,
  seatsTaken: 1,
  active: true,
  version: 1,
  startDate: '2027-01-04',
  teacher: { id: 't1', name: 'Thầy Bình' },
  assistants: [],
  sessions: [session()],
  enrollments: [
    {
      id: 'e1',
      studentId: 'a',
      studentName: 'An',
      studentCode: 'HV-000001',
      classId: 'c1',
      status: 'ACTIVE',
      overrides: [],
      reason: null,
    },
  ],
  canManage: true,
  ...extra,
});

test('asks before enrolling a student the course warns about, and says what', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /classes/c1': () => [200, klass()],
    'GET /students': () => [
      200,
      {
        items: [
          {
            id: 'z',
            code: 'HV-000009',
            name: 'Zung',
            birthDate: '2000-01-01',
            school: null,
            grade: null,
            interests: null,
            abilities: null,
            branchId: 'b1',
            active: true,
            version: 1,
          },
        ],
        page: 1,
        pageSize: 20,
        total: 1,
      },
    ],
    'POST /classes/c1/enrollments': (body) => {
      sent.push(body);
      return (body as { overrideWarnings?: boolean }).overrideWarnings
        ? [201, klass().enrollments[0]]
        : [409, failure('WARNINGS', 'Có cảnh báo', [{ warning: 'AGE' }])];
    },
  });
  renderWithQuery(<ClassView id="c1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Ghi danh học viên' }));
  fireEvent.change(screen.getByLabelText('Tìm học viên'), { target: { value: 'Zung' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Chọn Zung' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ghi danh' }));
  expect(await screen.findByText(/ngoài độ tuổi của khóa/)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Vẫn ghi danh' }));
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toEqual({ studentId: 'z', overrideWarnings: true });
});

test('names the clash when a session cannot be moved', async () => {
  stubApi({
    'GET /classes/c1': () => [200, klass()],
    'GET /rooms': () => [
      200,
      {
        items: [
          { id: 'r1', branchId: 'b1', name: 'Phòng A', capacity: null, active: true, version: 1 },
        ],
      },
    ],
    'GET /class-staff': () => [200, { items: [{ id: 't1', name: 'Thầy Bình', role: 'TEACHER' }] }],
    'PATCH /sessions/s1': () => [
      409,
      failure('SCHEDULE_CONFLICT', 'Lịch bị trùng', [{ kind: 'ROOM' }]),
    ],
  });
  renderWithQuery(<ClassView id="c1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Đổi lịch buổi 1' }));
  fireEvent.change(await screen.findByLabelText('Lý do'), { target: { value: 'Đổi ca' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(await screen.findByText(/phòng đã có lớp khác/)).toBeDefined();
});

test('shows a teacher the class without management controls', async () => {
  stubApi({ 'GET /classes/c1': () => [200, klass({ canManage: false })] });
  renderWithQuery(<ClassView id="c1" />);
  await screen.findByText('Robot sáng thứ hai');
  expect(
    screen.queryByRole('button', { name: /Ghi danh|Đổi lịch|Hủy buổi|Giữ chỗ|Đổi giáo viên/ }),
  ).toBeNull();
  expect(screen.getByText('An')).toBeDefined();
});
