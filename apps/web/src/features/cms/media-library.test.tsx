import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { renderWithQuery, stubApi } from '../../test/render';
import { ShowcasePanel } from './showcase-panel';

const MEDIA = '77777777-7777-4777-8777-777777777777';
const S1 = '88888888-8888-4888-8888-888888888888';
const S2 = '99999999-9999-4999-8999-999999999999';
const UPLOAD = 'http://storage.test/bucket/m1?signature=x';

const media = (extra: object = {}) => ({
  id: MEDIA,
  fileName: 'ngay-hoi.webp',
  mimeType: 'image/webp',
  size: 3,
  alt: 'Ngày hội',
  folder: 'Album hè',
  createdAt: '2026-12-17T03:00:00.000Z',
  ...extra,
});

/**
 * jsdom keeps a file set by a test out of FormData; the form reads it from there. Also,
 * a required file input stays "missing" for jsdom's validation, so forms are submitted
 * directly rather than through the button.
 */
beforeEach(() => {
  const Real = FormData;
  vi.stubGlobal(
    'FormData',
    class extends Real {
      constructor(form?: HTMLFormElement) {
        super(form);
        form?.querySelectorAll<HTMLInputElement>('input[type=file][name]').forEach((input) => {
          if (input.files?.[0]) this.set(input.name, input.files[0]);
        });
      }
    },
  );
});

const upload = () =>
  fireEvent.submit(screen.getByRole('button', { name: 'Tải lên' }).closest('form')!);

function choose(name: string) {
  fireEvent.change(screen.getByLabelText('Ảnh hoặc video (PNG, JPEG, WebP, MP4)'), {
    target: { files: [new File(['abc'], name, { type: 'image/webp' })] },
  });
  fireEvent.change(screen.getByLabelText('Mô tả ảnh'), { target: { value: 'Ngày hội' } });
  fireEvent.change(screen.getByLabelText('Thư mục (album)'), { target: { value: 'Album hè' } });
}

test('WEB-29: uploads a file into an album: ticket, upload to storage, then complete', async () => {
  const sent: unknown[] = [];
  const calls = stubApi({
    'GET /cms/blocks': () => [200, { items: [] }],
    'POST /cms/media': (body) => {
      sent.push(body);
      return [201, { id: MEDIA, uploadUrl: UPLOAD }];
    },
    [`PUT ${UPLOAD.split('?')[0]}`]: () => [200, {}],
    [`POST /cms/media/${MEDIA}/complete`]: () => [204, null],
  });
  renderWithQuery(<ShowcasePanel canAuthor canPublish />);
  choose('ngay-hoi.webp');
  upload();
  await vi.waitFor(() =>
    expect(calls()).toEqual(
      expect.arrayContaining([`POST /cms/media/${MEDIA}/complete`, `PUT ${UPLOAD}`]),
    ),
  );
  expect(sent).toEqual([
    {
      fileName: 'ngay-hoi.webp',
      mimeType: 'image/webp',
      size: 3,
      alt: 'Ngày hội',
      folder: 'Album hè',
      studentIds: [],
    },
  ]);
  // Storage first, then the API is told the file is there.
  const order = calls().filter((c) => c.startsWith('PUT') || c.endsWith('/complete'));
  expect(order).toEqual([`PUT ${UPLOAD}`, `POST /cms/media/${MEDIA}/complete`]);
});

test('WEB-29: says so when storage refuses the file, and does not mark it complete', async () => {
  const calls = stubApi({
    'GET /cms/blocks': () => [200, { items: [] }],
    'POST /cms/media': () => [201, { id: MEDIA, uploadUrl: UPLOAD }],
    [`PUT ${UPLOAD.split('?')[0]}`]: () => [403, {}],
  });
  renderWithQuery(<ShowcasePanel canAuthor canPublish />);
  choose('ngay-hoi.webp');
  upload();
  expect(await screen.findByText('Không tải được tệp lên kho lưu trữ')).toBeDefined();
  expect(calls().some((c) => c.endsWith('/complete'))).toBe(false);
});

test('WEB-29: a block picks a file by album and description, and shows a withdrawn one', async () => {
  stubApi({
    'GET /cms/blocks': () => [200, { items: [] }],
    'GET /cms/media': () => [
      200,
      {
        items: [media(), media({ id: S1, alt: 'Lớp robot', folder: '', withdrawn: true })],
      },
    ],
  });
  renderWithQuery(<ShowcasePanel canAuthor canPublish />);
  fireEvent.click(screen.getByRole('button', { name: 'Thêm nội dung' }));
  // The picker is drawn again once the list arrives, so it is looked up each time.
  await vi.waitFor(() =>
    expect(
      [...screen.getByLabelText('Ảnh, video').querySelectorAll('option')].map((o) => o.textContent),
    ).toEqual(['Không dùng', 'Album hè / Ngày hội', 'Lớp robot (đã gỡ: phụ huynh rút đồng ý)']),
  );
});

test('WEB-29: someone who cannot author sees the content but no upload', async () => {
  stubApi({ 'GET /cms/blocks': () => [200, { items: [] }] });
  renderWithQuery(<ShowcasePanel canAuthor={false} canPublish={false} />);
  expect(await screen.findByText('Chưa có nội dung')).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Tải lên' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Thêm nội dung' })).toBeNull();
});

test('LMS-47: only children whose parents agreed can be tagged, and they go with the upload', async () => {
  const sent: { studentIds?: string[] }[] = [];
  const asked: string[] = [];
  stubApi({
    'GET /cms/blocks': () => [200, { items: [] }],
    'GET /cms/consented-students': () => {
      asked.push('q');
      return [
        200,
        {
          items: [
            { id: S1, name: 'Bé An', branchName: 'Cơ sở Bắc' },
            { id: S2, name: 'Bé Anh', branchName: 'Cơ sở Nam' },
          ],
        },
      ];
    },
    'POST /cms/media': (body) => {
      sent.push(body as { studentIds?: string[] });
      return [201, { id: MEDIA, uploadUrl: UPLOAD }];
    },
    [`PUT ${UPLOAD.split('?')[0]}`]: () => [200, {}],
    [`POST /cms/media/${MEDIA}/complete`]: () => [204, null],
  });
  renderWithQuery(<ShowcasePanel canAuthor canPublish />);
  const search = screen.getByLabelText('Trẻ nhận ra được trong ảnh (tìm theo tên)');
  fireEvent.change(search, { target: { value: 'A' } });
  // One letter is not a search.
  expect(asked).toEqual([]);
  fireEvent.change(search, { target: { value: 'An' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm Bé An (Cơ sở Bắc)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Thêm Bé Anh (Cơ sở Nam)' }));
  // A child added is no longer offered; one can be taken off again.
  expect(screen.queryByRole('button', { name: /^Thêm Bé An / })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ Bé Anh' }));
  choose('lop.webp');
  upload();
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]?.studentIds).toEqual([S1]);
  // After the upload the list of tagged children is cleared.
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Bỏ Bé An' })).toBeNull());
});

test('LMS-47: says plainly when no child of that name may be shown', async () => {
  stubApi({
    'GET /cms/blocks': () => [200, { items: [] }],
    'GET /cms/consented-students': () => [200, { items: [] }],
  });
  renderWithQuery(<ShowcasePanel canAuthor canPublish />);
  fireEvent.change(screen.getByLabelText('Trẻ nhận ra được trong ảnh (tìm theo tên)'), {
    target: { value: 'Bình' },
  });
  expect(
    await screen.findByText('Không có học viên nào tên này mà phụ huynh đã đồng ý đăng ảnh.'),
  ).toBeDefined();
});
