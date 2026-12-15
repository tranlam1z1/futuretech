import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ClassView } from './class-view';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
beforeEach(() => vi.clearAllMocks());

const session = (number: number, lessonTitle: string | null) => ({
  id: `s${number}`,
  classId: 'c1',
  className: 'Robot',
  classCode: 'ROB-01',
  number,
  startsAt: '2027-01-04T10:30:00.000Z',
  endsAt: '2027-01-04T12:00:00.000Z',
  roomId: 'r1',
  roomName: 'Phòng A',
  teacherId: 't1',
  teacherName: 'Thầy Bình',
  status: 'PLANNED',
  version: 1,
  lessonTitle,
});
const klass = (extra: object = {}) => ({
  id: 'c1',
  code: 'ROB-01',
  name: 'Robot',
  branchId: 'b1',
  courseId: 'k1',
  courseName: 'Cấp 1',
  teacherName: 'Thầy Bình',
  capacity: 10,
  seatsTaken: 0,
  active: true,
  version: 1,
  startDate: '2027-01-04',
  teacher: { id: 't1', name: 'Thầy Bình' },
  assistants: [],
  sessions: [session(1, 'Bài cảm biến'), session(2, null)],
  enrollments: [],
  canManage: true,
  ...extra,
});
const course = {
  id: 'k1',
  programId: 'p',
  code: 'C',
  name: 'Cấp 1',
  level: 1,
  ageMin: 6,
  ageMax: 12,
  prerequisiteId: null,
  active: true,
  version: 1,
  programName: 'Robotics',
  teachers: [],
  chapters: [
    {
      id: 'ch',
      title: 'Chương 1',
      position: 1,
      lessons: [
        {
          id: 'l1',
          title: 'Bài cảm biến',
          position: 1,
          tags: [],
          published: true,
          openStatus: null,
        },
        {
          id: 'l2',
          title: 'Bài động cơ',
          position: 2,
          tags: [],
          published: true,
          openStatus: null,
        },
        { id: 'l3', title: 'Bài nháp', position: 3, tags: [], published: false, openStatus: null },
      ],
    },
  ],
};

test('shows the lesson each session has, or says there is none', async () => {
  stubApi({ 'GET /classes/c1': () => [200, klass()] });
  renderWithQuery(<ClassView id="c1" />);
  expect(await screen.findByText('Bài: Bài cảm biến')).toBeDefined();
  expect(screen.getByText('Chưa gắn bài')).toBeDefined();
});

test('attaches a published lesson of the course to a session', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /classes/c1': () => [200, klass()],
    'GET /courses/k1': () => [200, course],
    'PUT /sessions/s2/lesson': (body) => {
      sent.push(body);
      return [200, { sessionId: 's2', lessonId: 'l2', lessonTitle: 'Bài động cơ' }];
    },
  });
  renderWithQuery(<ClassView id="c1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Gắn bài buổi 2' }));
  expect(await screen.findByRole('option', { name: 'Bài động cơ' })).toBeDefined();
  expect(screen.queryByRole('option', { name: 'Bài nháp' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Bài giảng'), { target: { value: 'l2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gắn bài' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ lessonId: 'l2' });
});

test('attaches lessons in course order with one button and reports the count', async () => {
  const calls = stubApi({
    'GET /classes/c1': () => [200, klass()],
    'POST /classes/c1/lessons/auto': () => [200, { assigned: 1, skipped: 1 }],
  });
  renderWithQuery(<ClassView id="c1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Gắn bài theo thứ tự' }));
  expect(await screen.findByText('Đã gắn 1 buổi, bỏ qua 1 buổi')).toBeDefined();
  expect(calls()).toContain('POST /classes/c1/lessons/auto');
});

test('explains a refusal to attach', async () => {
  stubApi({
    'GET /classes/c1': () => [200, klass()],
    'POST /classes/c1/lessons/auto': () => [
      409,
      failure('NO_PUBLISHED_VERSION', 'Khóa chưa có bài đã công bố'),
    ],
  });
  renderWithQuery(<ClassView id="c1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Gắn bài theo thứ tự' }));
  expect(await screen.findByText('Khóa chưa có bài đã công bố')).toBeDefined();
});

test('hides attaching from people who cannot manage the class', async () => {
  stubApi({ 'GET /classes/c1': () => [200, klass({ canManage: false })] });
  renderWithQuery(<ClassView id="c1" />);
  await screen.findByText('Bài: Bài cảm biến');
  expect(screen.queryByRole('button', { name: /Gắn bài/ })).toBeNull();
});
