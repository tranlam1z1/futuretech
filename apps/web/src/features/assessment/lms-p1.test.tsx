import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import CertificatesPage from '../../app/(site)/certificates/page';
import { translator } from '../../lib/i18n';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { CertificateQr } from './certificate-qr';
import { ClassAssessment } from './class-assessment';
import { ReportForm } from './staff-messages';
import { StudentAssignment } from './student-work';

const check = vi.hoisted(() => ({ result: null as unknown, template: null as unknown }));
vi.mock('../../lib/locale', () => ({ getT: async () => translator('vi') }));
vi.mock('../../lib/public-api', () => ({
  checkCertificate: async () => check.result,
  getCertificateTemplate: async () => check.template,
}));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

beforeEach(() => {
  check.result = null;
  check.template = null;
});

// --- LMS-25: a pupil hands in a project -------------------------------------------------

const attempt = (extra: object = {}) => ({
  id: 'sub1',
  attempt: 1,
  status: 'SUBMITTED',
  late: false,
  startedAt: null,
  submittedAt: '2026-12-16T03:00:00.000Z',
  text: 'Robot của em',
  link: 'https://scratch.mit.edu/projects/1',
  answers: {},
  graded: false,
  score: null,
  comment: null,
  ...extra,
});
const project = (extra: object = {}) => ({
  id: 'p1',
  kind: 'PROJECT',
  title: 'Robot dò line',
  instructions: 'Quay video robot chạy hết đường',
  status: 'PUBLISHED',
  dueAt: null,
  timeLimitMin: null,
  maxAttempts: 1,
  maxScore: 10,
  rubric: [
    { name: 'Hoàn thành yêu cầu', max: 4 },
    { name: 'Sáng tạo', max: 2 },
  ],
  questions: [],
  attempts: [],
  ...extra,
});

test('LMS-25: a pupil hands in a project with a description and a link, seeing the rubric', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /me/student/assignments/p1': () => [200, project()],
    'POST /me/student/assignments/p1/submit': (body) => {
      sent.push(body);
      return [200, project({ attempts: [attempt()] })];
    },
    'GET /record-files/SUBMISSION/sub1': () => [200, { items: [] }],
  });
  renderWithQuery(<StudentAssignment id="p1" />);
  expect(
    await screen.findByText('Cô thầy chấm theo: Hoàn thành yêu cầu (4), Sáng tạo (2)'),
  ).toBeDefined();
  fireEvent.change(screen.getByLabelText('Mô tả bài làm'), { target: { value: 'Robot của em' } });
  fireEvent.change(screen.getByLabelText(/Liên kết đến sản phẩm/), {
    target: { value: 'https://scratch.mit.edu/projects/1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
  expect(await screen.findByText('Đang chờ cô thầy chấm và công bố điểm')).toBeDefined();
  expect(sent).toEqual([{ text: 'Robot của em', link: 'https://scratch.mit.edu/projects/1' }]);
  // One attempt only: the form is gone, and a video or Scratch file can be added to it.
  expect(screen.queryByRole('button', { name: 'Nộp bài' })).toBeNull();
  expect(
    await screen.findByLabelText('Thêm ảnh, video, PDF hoặc .sb3 (tối đa 50 MB)'),
  ).toBeDefined();
});

test('LMS-25: a pupil uploads a video to the handed-in project', async () => {
  const sent: unknown[] = [];
  const calls = stubApi({
    'GET /me/student/assignments/p1': () => [200, project({ attempts: [attempt()] })],
    'GET /record-files/SUBMISSION/sub1': () => [200, { items: [] }],
    'POST /record-files/SUBMISSION/sub1': (body) => {
      sent.push(body);
      return [201, { id: 'f0000000-0000-4000-8000-000000000001', uploadUrl: 'http://s.test/u' }];
    },
    'PUT http://s.test/u': () => [200, {}],
    'POST /record-file/f0000000-0000-4000-8000-000000000001/complete': () => [204, null],
  });
  renderWithQuery(<StudentAssignment id="p1" />);
  fireEvent.change(await screen.findByLabelText('Thêm ảnh, video, PDF hoặc .sb3 (tối đa 50 MB)'), {
    target: { files: [new File(['mp4'], 'robot.mp4', { type: 'video/mp4' })] },
  });
  await vi.waitFor(() =>
    expect(calls()).toContain('POST /record-file/f0000000-0000-4000-8000-000000000001/complete'),
  );
  expect(sent).toEqual([{ fileName: 'robot.mp4', mimeType: 'video/mp4', size: 3 }]);
});

test('LMS-25: a graded project shows the score and the comment, and takes no more files', async () => {
  stubApi({
    'GET /me/student/assignments/p1': () => [
      200,
      project({
        attempts: [attempt({ status: 'GRADED', graded: true, score: 8, comment: 'Rất sáng tạo' })],
      }),
    ],
    'GET /record-files/SUBMISSION/sub1': () => [
      200,
      {
        items: [
          {
            id: 'f0000000-0000-4000-8000-000000000002',
            fileName: 'robot.mp4',
            size: 3,
            createdAt: '2026-12-16T03:00:00.000Z',
          },
        ],
      },
    ],
  });
  renderWithQuery(<StudentAssignment id="p1" />);
  expect(await screen.findByText('Điểm: 8/10')).toBeDefined();
  expect(screen.getByText('Nhận xét: Rất sáng tạo')).toBeDefined();
  expect(await screen.findByRole('button', { name: 'Tải robot.mp4' })).toBeDefined();
  expect(screen.queryByLabelText(/Thêm ảnh, video/)).toBeNull();
});

test('LMS-25: shows the reason a submission is refused', async () => {
  stubApi({
    'GET /me/student/assignments/p1': () => [200, project()],
    'POST /me/student/assignments/p1/submit': () => [
      400,
      failure('INVALID_LINK', 'Liên kết phải bắt đầu bằng https://'),
    ],
  });
  renderWithQuery(<StudentAssignment id="p1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Nộp bài' }));
  expect(await screen.findByText('Liên kết phải bắt đầu bằng https://')).toBeDefined();
});

// --- LMS-29 and LMS-33: the class gradebook and certificates ------------------------------

const klass = {
  id: 'c1',
  code: 'ROB-01',
  name: 'Robot sáng thứ hai',
  branchId: 'b1',
  courseId: 'k1',
  courseName: 'Cấp 1',
  teacherName: 'Thầy Bình',
  capacity: 10,
  seatsTaken: 2,
  active: true,
  version: 1,
  startDate: '2027-01-04',
  teacher: { id: 't1', name: 'Thầy Bình' },
  assistants: [],
  sessions: [],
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
    {
      id: 'e2',
      studentId: 'b',
      studentName: 'Bình',
      studentCode: 'HV-000002',
      classId: 'c1',
      status: 'ACTIVE',
      overrides: [],
      reason: null,
    },
  ],
  canManage: true,
};
const gradebook = {
  assignments: [
    { id: 'x1', title: 'Robot dò line', kind: 'PROJECT', status: 'CLOSED', maxScore: 10 },
    { id: 'x2', title: 'Kiểm tra cảm biến', kind: 'QUIZ', status: 'PUBLISHED', maxScore: 5 },
  ],
  rows: [
    {
      enrollmentId: 'e1',
      studentId: 'a',
      studentName: 'An',
      cells: [
        { assignmentId: 'x1', score: 8, published: true },
        { assignmentId: 'x2', score: 4, published: false },
      ],
      averagePercent: 80,
      sessions: [{ number: 1, percent: 80 }],
      chapters: [
        { title: 'Chương 1: Động cơ', percent: 80 },
        { title: 'Chương 2: Cảm biến', percent: null },
      ],
    },
    {
      enrollmentId: 'e2',
      studentId: 'b',
      studentName: 'Bình',
      cells: [
        { assignmentId: 'x1', score: null, published: false },
        { assignmentId: 'x2', score: null, published: false },
      ],
      averagePercent: null,
      sessions: [],
      chapters: [],
    },
  ],
};
const certificates = (issued: boolean, revoked = false) => ({
  rule: { minAttendance: 80, minAverage: 50 },
  items: [
    {
      enrollmentId: 'e1',
      studentName: 'An',
      attendanceRate: 100,
      averageScore: 80,
      graded: 1,
      finalScore: 86,
      problems: [],
      certificate: issued
        ? {
            id: 'cert1',
            code: 'FT-0123456789AB',
            issuedAt: '2026-12-17T03:00:00.000Z',
            revoked,
            revokeReason: revoked ? 'Cấp nhầm' : null,
          }
        : null,
    },
    {
      enrollmentId: 'e2',
      studentName: 'Bình',
      attendanceRate: 40,
      averageScore: 0,
      graded: 0,
      finalScore: 16,
      problems: ['Chuyên cần 40% < 80%'],
      certificate: null,
    },
  ],
});
const classRoutes = (extra: Record<string, (body: unknown) => [number, unknown]> = {}) => ({
  'GET /classes/c1': () => [200, klass] as [number, unknown],
  'GET /classes/c1/assignments': () => [200, { items: [] }] as [number, unknown],
  'GET /classes/c1/gradebook': () => [200, gradebook] as [number, unknown],
  'GET /classes/c1/announcements': () => [200, { items: [] }] as [number, unknown],
  'GET /classes/c1/certificates': () => [200, certificates(false)] as [number, unknown],
  ...extra,
});

test('LMS-29: the gradebook shows scores, unpublished ones apart, and shares by session and chapter', async () => {
  stubApi(classRoutes());
  renderWithQuery(<ClassAssessment classId="c1" canIssue={false} />);
  const table = await screen.findByRole('region', { name: 'Sổ điểm' });
  const headers = within(table)
    .getAllByRole('columnheader')
    .map((h) => h.textContent);
  expect(headers).toEqual([
    'Học viên',
    'Robot dò line (/10)',
    'Kiểm tra cảm biến (/5)',
    'Trung bình',
  ]);
  const [, an, binh] = within(table).getAllByRole('row');
  const cells = within(an!).getAllByRole('cell');
  expect(cells[1]!.textContent).toBe('8');
  expect(cells[2]!.textContent).toBe('4');
  expect(cells[2]!.className).toContain('italic');
  expect(cells[1]!.className).not.toContain('italic');
  expect(cells[3]!.textContent).toContain('80%');
  expect(within(cells[3]!).getByText('Buổi 1: 80%')).toBeDefined();
  expect(within(cells[3]!).getByText('Chương 1: Động cơ: 80%')).toBeDefined();
  expect(within(cells[3]!).getByText('Chương 2: Cảm biến: —')).toBeDefined();
  expect(
    within(binh!)
      .getAllByRole('cell')
      .map((c) => c.textContent),
  ).toEqual(['Bình', '—', '—', '—']);
  // A teacher without the right sees no certificates.
  expect(screen.queryByRole('heading', { name: 'Chứng chỉ' })).toBeNull();
});

test('LMS-29: an empty gradebook says why', async () => {
  stubApi(classRoutes({ 'GET /classes/c1/gradebook': () => [200, { assignments: [], rows: [] }] }));
  renderWithQuery(<ClassAssessment classId="c1" canIssue={false} />);
  expect(await screen.findByText('Chưa có điểm')).toBeDefined();
});

test('LMS-33: the academic office issues a certificate only to an eligible pupil', async () => {
  let issued = false;
  const calls = stubApi(
    classRoutes({
      'GET /classes/c1/certificates': () => [200, certificates(issued)],
      'POST /enrollments/e1/certificate': () => {
        issued = true;
        return [201, certificates(true).items[0]!.certificate];
      },
    }),
  );
  renderWithQuery(<ClassAssessment classId="c1" canIssue />);
  expect(await screen.findByText(/chuyên cần từ 80% số buổi/)).toBeDefined();
  expect(screen.getByText('Chuyên cần 40% < 80%')).toBeDefined();
  expect(
    screen.getByRole('button', { name: 'Cấp chứng chỉ cho Bình' }).hasAttribute('disabled'),
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Cấp chứng chỉ cho An' }));
  expect(await screen.findByText('Đã cấp FT-0123456789AB')).toBeDefined();
  expect(calls()).not.toContain('POST /enrollments/e2/certificate');
});

test('LMS-33: revoking asks for a reason', async () => {
  let revoked = false;
  const sent: unknown[] = [];
  stubApi(
    classRoutes({
      'GET /classes/c1/certificates': () => [200, certificates(true, revoked)],
      'POST /certificates/cert1/revoke': (body) => {
        sent.push(body);
        revoked = true;
        return [200, certificates(true, true).items[0]!.certificate];
      },
    }),
  );
  renderWithQuery(<ClassAssessment classId="c1" canIssue />);
  fireEvent.click(await screen.findByRole('button', { name: 'Thu hồi chứng chỉ của An' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Lý do thu hồi'), {
    target: { value: 'Cấp nhầm' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Thu hồi' }));
  expect(await screen.findByText('Đã thu hồi (Cấp nhầm)')).toBeDefined();
  expect(sent).toEqual([{ reason: 'Cấp nhầm' }]);
});

test('LMS-33: the QR code on a certificate opens its public check page', async () => {
  renderWithQuery(<CertificateQr code="FT-0123456789AB" />);
  const image = await screen.findByRole('img', { name: 'Mã QR tra cứu chứng chỉ FT-0123456789AB' });
  expect(image.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
});

test('LMS-33: a valid certificate prints with the organisation wording and signer', async () => {
  const print = vi.fn();
  vi.stubGlobal('print', print);
  check.result = {
    code: 'FT-0123456789AB',
    valid: true,
    studentName: 'N. V. An',
    courseName: 'Robotics cấp 1',
    issuedAt: '2026-12-17T03:00:00.000Z',
    revokedAt: null,
  };
  check.template = {
    title: 'Chứng nhận hoàn thành',
    message: 'Chúc mừng em!',
    signerName: 'Nguyễn Đức',
    signerTitle: 'Giám đốc',
  };
  renderWithQuery(
    await CertificatesPage({ searchParams: Promise.resolve({ code: 'FT-0123456789AB' }) }),
  );
  const paper = screen.getByRole('article');
  expect(within(paper).getByRole('heading', { name: 'Chứng nhận hoàn thành' })).toBeDefined();
  expect(within(paper).getByText('N. V. An')).toBeDefined();
  expect(within(paper).getByText('Robotics cấp 1')).toBeDefined();
  expect(within(paper).getByText('Chúc mừng em!')).toBeDefined();
  expect(within(paper).getByText('Nguyễn Đức')).toBeDefined();
  expect(screen.getByText('Chứng chỉ hợp lệ')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'In hoặc lưu PDF' }));
  expect(print).toHaveBeenCalledOnce();
});

test('LMS-33: a revoked certificate is shown as revoked and cannot be printed', async () => {
  check.result = {
    code: 'FT-0123456789AB',
    valid: false,
    studentName: 'N. V. An',
    courseName: 'Robotics cấp 1',
    issuedAt: '2026-12-17T03:00:00.000Z',
    revokedAt: '2026-12-18T03:00:00.000Z',
  };
  renderWithQuery(
    await CertificatesPage({ searchParams: Promise.resolve({ code: 'FT-0123456789AB' }) }),
  );
  expect(screen.getByText('Chứng chỉ đã bị thu hồi')).toBeDefined();
  expect(screen.queryByRole('article')).toBeNull();
  expect(screen.queryByRole('button', { name: 'In hoặc lưu PDF' })).toBeNull();
});

// --- LMS-37: the report after a session, with each child's photos -------------------------

test('LMS-37: the teacher sends the report with a comment per child, then adds their photos', async () => {
  let published = false;
  const sent: unknown[] = [];
  const reports = () => ({
    items: published
      ? [
          {
            id: 'r1',
            studentId: 'a',
            studentName: 'An',
            summary: 'Lắp động cơ',
            comment: 'Tập trung',
            publishedAt: '2026-12-17T03:00:00.000Z',
          },
          {
            id: 'r2',
            studentId: 'b',
            studentName: 'Bình',
            summary: 'Lắp động cơ',
            comment: null,
            publishedAt: '2026-12-17T03:00:00.000Z',
          },
        ]
      : [],
  });
  const calls = stubApi({
    'GET /classes/c1': () => [200, klass],
    'GET /sessions/s1/reports': () => [200, reports()],
    'POST /sessions/s1/report': (body) => {
      sent.push(body);
      published = true;
      return [200, { students: 2, notified: 2 }];
    },
    'GET /record-files/REPORT/r1': () => [200, { items: [] }],
    'GET /record-files/REPORT/r2': () => [200, { items: [] }],
    'POST /record-files/REPORT/r1': () => [
      201,
      { id: 'f0000000-0000-4000-8000-000000000003', uploadUrl: 'http://s.test/photo' },
    ],
    'PUT http://s.test/photo': () => [200, {}],
    'POST /record-file/f0000000-0000-4000-8000-000000000003/complete': () => [204, null],
  });
  renderWithQuery(<ReportForm sessionId="s1" classId="c1" />);
  // No photo before the report exists.
  expect(await screen.findByLabelText('Nội dung buổi học')).toBeDefined();
  expect(screen.queryByText(/Ảnh, video của/)).toBeNull();
  fireEvent.change(screen.getByLabelText('Nội dung buổi học'), {
    target: { value: 'Lắp động cơ' },
  });
  fireEvent.change(screen.getByLabelText('Nhận xét về An'), { target: { value: 'Tập trung' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi báo cáo' }));
  expect(
    await screen.findByText(/Đã gửi báo cáo cho 2 học viên \(2 thông báo mới\)/),
  ).toBeDefined();
  expect(sent).toEqual([
    {
      summary: 'Lắp động cơ',
      comments: [
        { studentId: 'a', comment: 'Tập trung' },
        { studentId: 'b', comment: '' },
      ],
    },
  ]);
  // Each child has their own photos: An's go to An's report only.
  const an = (await screen.findByRole('heading', { name: 'Ảnh, video của An' })).parentElement!;
  expect(screen.getByRole('heading', { name: 'Ảnh, video của Bình' })).toBeDefined();
  fireEvent.change(await within(an).findByLabelText(/Thêm ảnh, video/), {
    target: { files: [new File(['jpg'], 'an.jpg', { type: 'image/jpeg' })] },
  });
  await vi.waitFor(() =>
    expect(calls()).toContain('POST /record-file/f0000000-0000-4000-8000-000000000003/complete'),
  );
  expect(calls()).not.toContain('POST /record-files/REPORT/r2');
});

test('LMS-37: a class without pupils has nothing to report', async () => {
  stubApi({
    'GET /classes/c1': () => [200, { ...klass, enrollments: [] }],
    'GET /sessions/s1/reports': () => [200, { items: [] }],
  });
  renderWithQuery(<ReportForm sessionId="s1" classId="c1" />);
  expect(await screen.findByText('Lớp chưa có học viên')).toBeDefined();
});
