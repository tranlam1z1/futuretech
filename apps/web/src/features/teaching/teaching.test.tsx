import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { Slideshow } from './slideshow';
import { TeacherDashboard } from './teacher-dashboard';
import { LessonPanel } from './lesson-panel';
import { HostsPanel } from './hosts-panel';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
beforeEach(() => vi.clearAllMocks());

const lesson = (extra: object = {}) => ({
  assigned: true,
  lessonId: 'l1',
  lessonTitle: 'Bài cảm biến',
  pinned: false,
  canTeach: true,
  progress: { doneSlides: [], totalSlides: 0, note: 'Ghi chú cũ' },
  version: {
    id: 'v1',
    number: 2,
    title: 'Bài cảm biến',
    content: '<h2>Phần 1</h2><p>Nội dung một</p><h2>Phần 2</h2><p>Nội dung hai</p>',
    items: [
      {
        kind: 'LINK',
        title: 'Scratch',
        url: 'https://scratch.mit.edu/x',
        youtubeId: null,
        resourceId: null,
        fileName: null,
        mimeType: null,
        allowed: true,
      },
      {
        kind: 'LINK',
        title: 'Lạ',
        url: 'https://khong-duyet.example/x',
        youtubeId: null,
        resourceId: null,
        fileName: null,
        mimeType: null,
        allowed: false,
      },
    ],
  },
  ...extra,
});

test('moves between slides with the buttons and the arrow keys', () => {
  stubApi({});
  renderWithQuery(<Slideshow sessionId="s1" lesson={lesson() as never} />);
  expect(screen.getByText('Nội dung một')).toBeDefined();
  expect(screen.getByText('Slide 1 / 4')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Slide sau' }));
  expect(screen.getByText('Nội dung hai')).toBeDefined();
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(screen.getByText('Nội dung một')).toBeDefined();
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(screen.getByText('Slide 3 / 4')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Slide trước' })).toBeDefined();
});

test('saves progress when a slide is marked taught, keeping the old note', async () => {
  const sent: unknown[] = [];
  stubApi({
    'PUT /sessions/s1/lesson/progress': (body) => {
      sent.push(body);
      return [200, { ok: true }];
    },
  });
  renderWithQuery(<Slideshow sessionId="s1" lesson={lesson() as never} />);
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã dạy' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ doneSlides: [0], totalSlides: 4, note: 'Ghi chú cũ' });
  expect(screen.getByRole('button', { name: 'Bỏ đánh dấu đã dạy' })).toBeDefined();
});

test('opens an approved link and blocks one that is not approved', () => {
  stubApi({});
  renderWithQuery(<Slideshow sessionId="s1" lesson={lesson() as never} />);
  fireEvent.click(screen.getByRole('button', { name: 'Slide sau' }));
  fireEvent.click(screen.getByRole('button', { name: 'Slide sau' }));
  const open = screen.getByRole('link', { name: /Scratch/ });
  expect(open.getAttribute('href')).toBe('https://scratch.mit.edu/x');
  expect(open.getAttribute('rel')).toBe('noopener noreferrer');
  fireEvent.click(screen.getByRole('button', { name: 'Slide sau' }));
  expect(screen.queryByRole('link', { name: /Lạ/ })).toBeNull();
  expect(screen.getByText(/chưa được duyệt/)).toBeDefined();
  expect(screen.getByText(/khong-duyet\.example/)).toBeDefined();
});

test('does not let anyone mark progress outside the teaching time', () => {
  stubApi({});
  renderWithQuery(<Slideshow sessionId="s1" lesson={lesson({ canTeach: false }) as never} />);
  expect(screen.getByText('Chưa đến giờ dạy hoặc đã hết thời gian ghi tiến độ')).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Đánh dấu đã dạy' })).toBeNull();
});

test('goes full screen on request', () => {
  stubApi({});
  const request = vi.fn(async () => undefined);
  renderWithQuery(<Slideshow sessionId="s1" lesson={lesson() as never} />);
  const stage = screen.getByTestId('stage');
  stage.requestFullscreen = request;
  fireEvent.click(screen.getByRole('button', { name: 'Toàn màn hình' }));
  expect(request).toHaveBeenCalledOnce();
});

test('tells the teacher when no lesson is attached to the session', async () => {
  stubApi({ 'GET /sessions/s1/lesson': () => [200, { assigned: false }] });
  renderWithQuery(<LessonPanel sessionId="s1" />);
  expect(await screen.findByText(/Chưa gắn bài giảng/)).toBeDefined();
});

test('explains a refusal outside the reading window', async () => {
  stubApi({
    'GET /sessions/s1/lesson': () => [
      403,
      failure('OUTSIDE_WINDOW', 'Chưa đến hoặc đã quá thời gian được mở học liệu của buổi này'),
    ],
  });
  renderWithQuery(<LessonPanel sessionId="s1" />);
  expect(await screen.findByText(/quá thời gian được mở/)).toBeDefined();
});

test('shows which version a taught session used, and offers to teach only when allowed', async () => {
  stubApi({ 'GET /sessions/s1/lesson': () => [200, lesson({ pinned: true })] });
  renderWithQuery(<LessonPanel sessionId="s1" />);
  expect(await screen.findByText('Bản 2, đã dùng để dạy buổi này')).toBeDefined();
  expect(screen.getByRole('link', { name: 'Vào chế độ trình chiếu' })).toBeDefined();
});

test('hides the teaching button until the time comes', async () => {
  stubApi({ 'GET /sessions/s1/lesson': () => [200, lesson({ canTeach: false })] });
  renderWithQuery(<LessonPanel sessionId="s1" />);
  await screen.findByText('Bản 2, công bố hiện tại');
  expect(screen.queryByRole('link', { name: 'Vào chế độ trình chiếu' })).toBeNull();
});

const dash = (extra: object = {}) => ({
  today: [],
  pendingAttendance: [],
  withoutLesson: [],
  unfinished: [],
  toGrade: [],
  needSupport: [],
  classes: [],
  ...extra,
});
const s = (id: string, name: string) => ({
  id,
  classId: 'c',
  className: name,
  classCode: 'X',
  number: 1,
  startsAt: '2027-01-04T10:30:00.000Z',
  endsAt: '2027-01-04T12:00:00.000Z',
  roomId: 'r',
  roomName: 'Phòng A',
  teacherId: 't',
  teacherName: 'Thầy',
  status: 'PLANNED',
  version: 1,
});

test('greets a teacher with a day of work', async () => {
  stubApi({
    'GET /teacher/dashboard': () => [
      200,
      dash({
        today: [s('1', 'Robot sáng')],
        pendingAttendance: [s('2', 'Scratch chiều')],
        withoutLesson: [s('3', 'Python tối')],
        classes: [
          {
            id: 'c',
            code: 'ROB-1',
            name: 'Robot sáng',
            courseName: 'Cấp 1',
            seatsTaken: 3,
            capacity: 10,
          },
        ],
      }),
    ],
  });
  renderWithQuery(<TeacherDashboard />);
  expect(await screen.findByRole('heading', { name: 'Hôm nay' })).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Chờ điểm danh' })).toBeDefined();
  expect(screen.getByRole('heading', { name: 'Buổi sắp tới chưa có bài giảng' })).toBeDefined();
  expect(screen.getByText('3/10 học viên')).toBeDefined();
});

test('says so when there is nothing to do', async () => {
  stubApi({ 'GET /teacher/dashboard': () => [200, dash()] });
  renderWithQuery(<TeacherDashboard />);
  expect(await screen.findByText('Hôm nay không có buổi dạy')).toBeDefined();
  expect(screen.queryByRole('heading', { name: 'Chờ điểm danh' })).toBeNull();
});

test('adds an approved domain and names a refusal', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /allowed-hosts': () => [200, { items: [] }],
    'POST /allowed-hosts': (body) => {
      sent.push(body);
      return (body as { host: string }).host === 'localhost'
        ? [
            400,
            failure('INVALID_HOST', 'Chỉ nhận tên miền, không nhận địa chỉ IP, cổng hay đường dẫn'),
          ]
        : [
            201,
            {
              id: 'h',
              host: 'scratch.mit.edu',
              name: 'Scratch',
              subdomains: false,
              active: true,
              version: 1,
            },
          ];
    },
  });
  renderWithQuery(<HostsPanel />);
  expect(await screen.findByText(/Chưa duyệt tên miền nào/)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Thêm tên miền' }));
  fireEvent.change(screen.getByLabelText('Tên miền'), { target: { value: 'localhost' } });
  fireEvent.change(screen.getByLabelText('Tên phần mềm'), { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  expect(await screen.findByText(/Chỉ nhận tên miền/)).toBeDefined();
  fireEvent.change(screen.getByLabelText('Tên miền'), { target: { value: 'scratch.mit.edu' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  await expect.poll(() => sent.length).toBe(2);
});
