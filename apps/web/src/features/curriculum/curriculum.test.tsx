import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderWithQuery, stubApi } from '../../test/render';
import { CatalogPanel } from './catalog-panel';
import { CourseView } from './course-view';
import { VersionPanel } from './version-panel';

const version = (extra: object = {}) => ({
  id: 'v1',
  lessonId: 'l1',
  number: 1,
  status: 'PUBLISHED',
  title: 'Bài cảm biến',
  content: '<p><strong>Mục tiêu</strong></p>',
  revision: 3,
  reviewNote: null,
  items: [],
  canEdit: false,
  canReview: false,
  canArchive: false,
  canDiscard: false,
  ...extra,
});
const item = (extra: object) => ({
  kind: 'LINK',
  title: 'Tài liệu',
  url: null,
  youtubeId: null,
  resourceId: null,
  fileName: null,
  mimeType: null,
  ...extra,
});
const serve = (value: object) => ({
  'GET /versions/v1': () => [200, value] as [number, unknown],
});
const show = () =>
  renderWithQuery(<VersionPanel versionId="v1" courseId="c1" onChanged={() => {}} />);

test('shows a published lesson read-only with a privacy-friendly video', async () => {
  stubApi(
    serve(
      version({
        items: [
          item({
            kind: 'YOUTUBE',
            title: 'Video',
            youtubeId: 'dQw4w9WgXcQ',
            url: 'https://youtu.be/dQw4w9WgXcQ',
          }),
          item({ url: 'https://scratch.mit.edu' }),
        ],
      }),
    ),
  );
  show();
  expect(await screen.findByText('Mục tiêu')).toBeDefined();
  expect(screen.getByTitle('Video').getAttribute('src')).toBe(
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  );
  expect(screen.getByRole('link', { name: 'Tài liệu' }).getAttribute('rel')).toBe(
    'noopener noreferrer',
  );
  expect(screen.queryByRole('button', { name: /Lưu|Gửi duyệt|Công bố/ })).toBeNull();
});

test('saves a draft with its revision and the added link', async () => {
  const sent: unknown[] = [];
  stubApi({
    ...serve(version({ status: 'DRAFT', canEdit: true })),
    'PUT /versions/v1': (body) => {
      sent.push(body);
      return [200, version({ status: 'DRAFT', canEdit: true, revision: 4 })];
    },
  });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm liên kết' }));
  fireEvent.change(screen.getByLabelText('Tên mục 1'), { target: { value: 'Scratch' } });
  fireEvent.change(screen.getByLabelText('Địa chỉ mục 1'), {
    target: { value: 'https://scratch.mit.edu' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({
    revision: 3,
    items: [{ kind: 'LINK', title: 'Scratch', url: 'https://scratch.mit.edu' }],
  });
});

test('uploads a file straight to storage, then has it verified', async () => {
  const calls = stubApi({
    ...serve(version({ status: 'DRAFT', canEdit: true })),
    'POST /courses/c1/resources': () => [201, { id: 'r1', uploadUrl: 'https://storage.test/up' }],
    'PUT https://storage.test/up': () => [204, undefined],
    'POST /resources/r1/complete': () => [
      200,
      { id: 'r1', fileName: 'bai.pdf', mimeType: 'application/pdf', size: 5, status: 'READY' },
    ],
  });
  show();
  const input = await screen.findByLabelText('Tải tệp lên');
  fireEvent.change(input, {
    target: { files: [new File(['%PDF-'], 'bai.pdf', { type: 'application/pdf' })] },
  });
  expect(await screen.findByDisplayValue('bai.pdf')).toBeDefined();
  expect(calls()).toContain('POST /resources/r1/complete');
});

test('asks for a reason before sending a lesson back', async () => {
  const calls = stubApi({
    ...serve(version({ status: 'IN_REVIEW', canReview: true })),
    'POST /versions/v1/reject': () => [200, { id: 'v1', status: 'DRAFT' }],
  });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Trả lại' }));
  fireEvent.change(screen.getByLabelText('Lý do trả lại'), { target: { value: 'Thiếu ảnh' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi trả lại' }));
  await expect.poll(calls).toContain('POST /versions/v1/reject');
});

const course = {
  id: 'c1',
  programId: 'p1',
  programName: 'Robotics',
  code: 'ROB-1',
  name: 'Cấp 1',
  level: 1,
  ageMin: 6,
  ageMax: 9,
  prerequisiteId: null,
  active: true,
  version: 1,
  teachers: [],
  chapters: [
    {
      id: 'ch1',
      title: 'Làm quen',
      position: 1,
      lessons: [
        {
          id: 'l1',
          title: 'Cảm biến',
          position: 1,
          tags: ['ev3'],
          published: true,
          openStatus: null,
        },
      ],
    },
  ],
};

test('gives a teacher the lessons without management controls', async () => {
  const calls = stubApi({ 'GET /courses/c1': () => [200, course] });
  renderWithQuery(<CourseView id="c1" canManage={false} canAuthor />);
  expect(await screen.findByRole('link', { name: 'Cảm biến' })).toBeDefined();
  expect(screen.getByRole('button', { name: 'Thêm bài vào Làm quen' })).toBeDefined();
  expect(screen.queryByRole('button', { name: /Gán giáo viên|Thêm chương|Sửa/ })).toBeNull();
  expect(calls()).toEqual(['GET /courses/c1']);
});

test('invites academic staff to start the catalogue', async () => {
  const onSent = vi.fn();
  stubApi({
    'GET /programs': () => [200, { items: [] }],
    'GET /lessons': () => [200, { items: [], page: 1, pageSize: 20, total: 0 }],
    'POST /programs': (body) => {
      onSent(body);
      return [
        201,
        { id: 'p1', code: 'ROB', name: 'Robotics', area: 'Robotics', active: true, version: 1 },
      ];
    },
  });
  renderWithQuery(<CatalogPanel canManage />);
  expect(await screen.findByText('Chưa có chương trình nào')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Thêm chương trình' }));
  fireEvent.change(screen.getByLabelText('Mã'), { target: { value: 'ROB' } });
  fireEvent.change(screen.getByLabelText('Tên'), { target: { value: 'Robotics' } });
  fireEvent.change(screen.getByLabelText('Mảng'), { target: { value: 'Robotics' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  await expect.poll(() => onSent.mock.calls.length).toBe(1);
});

const draft = (extra: object = {}) => version({ status: 'DRAFT', canEdit: true, ...extra });

test('remembers a save, so returning to the version does not show old text', async () => {
  stubApi({
    ...serve(draft()),
    'PUT /versions/v1': () => [200, draft({ revision: 4, title: 'Tên mới' })],
  });
  const client = new QueryClient();
  renderWithQuery(<VersionPanel versionId="v1" courseId="c1" onChanged={() => {}} />, client);
  fireEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));
  await expect
    .poll(() => client.getQueryData(['version', 'v1']))
    .toMatchObject({ revision: 4, title: 'Tên mới' });
});

test('does not call text typed during a save "saved"', async () => {
  let finish!: () => void;
  stubApi({
    ...serve(draft()),
    'PUT /versions/v1': () =>
      new Promise((resolve) => {
        finish = () => resolve([200, draft({ revision: 4 })]);
      }),
  });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));
  fireEvent.change(screen.getByLabelText('Tiêu đề bài'), { target: { value: 'Gõ thêm' } });
  await expect.poll(() => typeof finish).toBe('function');
  finish();
  await expect.poll(() => screen.getByRole('button', { name: 'Lưu nháp' })).toBeDefined();
  await new Promise((done) => setTimeout(done, 50));
  expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toHaveProperty('disabled', true);
  expect(screen.getByText('Có thay đổi chưa lưu')).toBeDefined();
});
