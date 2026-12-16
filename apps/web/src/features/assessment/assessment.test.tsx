import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { Inbox } from './inbox';
import { FamilyResults } from './family-results';
import { StudentAssignment } from './student-work';

beforeEach(() => vi.clearAllMocks());

const attempt = (extra: object = {}) => ({
  id: 'a1',
  attempt: 1,
  status: 'IN_PROGRESS',
  late: false,
  startedAt: '2026-12-16T01:00:00.000Z',
  submittedAt: null,
  text: null,
  link: null,
  answers: {},
  graded: false,
  score: null,
  comment: null,
  ...extra,
});
const quiz = (extra: object = {}) => ({
  id: 'q1',
  kind: 'QUIZ',
  title: 'Kiểm tra 1',
  instructions: null,
  status: 'PUBLISHED',
  dueAt: null,
  timeLimitMin: 10,
  maxAttempts: 1,
  maxScore: 3,
  rubric: [],
  questions: [
    { id: 'k1', kind: 'SINGLE', prompt: 'Hai cộng hai?', options: ['Ba', 'Bốn'], points: 2 },
    { id: 'k2', kind: 'TRUE_FALSE', prompt: 'Trời xanh', options: [], points: 1 },
  ],
  attempts: [attempt()],
  ...extra,
});

test('sends the chosen answers when a running quiz is handed in', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /me/student/assignments/q1': () => [200, quiz()],
    'POST /me/student/assignments/q1/submit': (body) => {
      sent.push(body);
      return [
        200,
        quiz({
          questions: [],
          attempts: [attempt({ status: 'SUBMITTED', submittedAt: '2026-12-16T01:05:00.000Z' })],
        }),
      ];
    },
  });
  renderWithQuery(<StudentAssignment id="q1" />);
  fireEvent.click(await screen.findByLabelText('Bốn'));
  fireEvent.click(screen.getByLabelText('Đúng'));
  fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ answers: { k1: 1, k2: true } });
  expect(await screen.findByText('Đang chờ cô thầy chấm và công bố điểm')).toBeDefined();
});

test('offers a start button before the quiz, and none once attempts are used', async () => {
  stubApi({ 'GET /me/student/assignments/q1': () => [200, quiz({ questions: [], attempts: [] })] });
  const first = renderWithQuery(<StudentAssignment id="q1" />);
  expect(await screen.findByRole('button', { name: 'Bắt đầu làm bài (10 phút)' })).toBeDefined();
  first.unmount();

  stubApi({
    'GET /me/student/assignments/q1': () => [
      200,
      quiz({
        questions: [],
        attempts: [attempt({ status: 'GRADED', graded: true, score: 3, comment: 'Giỏi' })],
      }),
    ],
  });
  renderWithQuery(<StudentAssignment id="q1" />);
  expect(await screen.findByText('Điểm: 3/3')).toBeDefined();
  expect(screen.getByText('Nhận xét: Giỏi')).toBeDefined();
  expect(screen.queryByRole('button', { name: /Bắt đầu/ })).toBeNull();
});

test('shows the server message when handing in is refused', async () => {
  stubApi({
    'GET /me/student/assignments/q1': () => [200, quiz()],
    'POST /me/student/assignments/q1/submit': () => [
      409,
      failure('NOT_STARTED', 'Em chưa bắt đầu bài này'),
    ],
  });
  renderWithQuery(<StudentAssignment id="q1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Nộp bài' }));
  expect(await screen.findByText('Em chưa bắt đầu bài này')).toBeDefined();
});

test('lists published grades and certificates for a family', async () => {
  stubApi({
    'GET /me/children/c1/grades': () => [
      200,
      {
        items: [
          {
            id: 'g1',
            className: 'Lớp A',
            title: 'Dự án 1',
            kind: 'PROJECT',
            attempt: 1,
            score: 9,
            maxScore: 10,
            comment: 'Rất tốt',
            publishedAt: '2026-12-16T01:00:00.000Z',
          },
        ],
      },
    ],
    'GET /me/children/c1/certificates': () => [200, { items: [] }],
    'GET /me/children/c1/progress': () => [
      200,
      {
        attendance: { total: 4, present: 3, items: [] },
        reports: [
          {
            id: 'r1',
            className: 'Lớp A',
            sessionNumber: 2,
            summary: 'Lắp xe',
            comment: 'Tập trung',
            publishedAt: '2026-12-16T01:00:00.000Z',
          },
        ],
      },
    ],
  });
  renderWithQuery(<FamilyResults base="/me/children/c1" />);
  expect(await screen.findByText(/Dự án 1/)).toBeDefined();
  expect(screen.getByText('Nhận xét: Rất tốt')).toBeDefined();
  expect(screen.queryByText('Chứng chỉ')).toBeNull();
  expect(screen.getByText('Có mặt 3/4 buổi đã điểm danh.')).toBeDefined();
  expect(screen.getByText('Nhận xét: Tập trung')).toBeDefined();
});

test('shows the inbox honestly and marks one notice read', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /me/notifications': () => [
      200,
      {
        unread: 1,
        items: [
          {
            id: 'n1',
            kind: 'ANNOUNCEMENT',
            title: 'Nghỉ lễ',
            body: 'Tuần sau nghỉ',
            childName: 'Bé A',
            read: false,
            createdAt: '2026-12-16T01:00:00.000Z',
          },
        ],
      },
    ],
    'POST /me/notifications/read': (body) => {
      sent.push(body);
      return [200, { updated: 1 }];
    },
  });
  renderWithQuery(<Inbox />);
  expect(await screen.findByText(/email, Zalo và SMS chưa được kết nối/)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc: Nghỉ lễ' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ ids: ['n1'] });
});
