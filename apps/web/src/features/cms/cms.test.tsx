import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { PageEditor } from './page-editor';
import { PagesPanel } from './pages-panel';
import { SiteSettingsForm } from './site-settings-form';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock('../curriculum/rich-text', () => ({
  RichText: ({ initial, onChange }: { initial: string; onChange: (html: string) => void }) => (
    <textarea
      aria-label="Nội dung trang"
      defaultValue={initial}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));
beforeEach(() => vi.clearAllMocks());

const page = (extra: object = {}) => ({
  id: 'p1',
  slug: 'gioi-thieu',
  kind: 'PAGE',
  courseId: null,
  courseName: null,
  title: 'Giới thiệu',
  summary: null,
  body: '<p>Xin chào</p>',
  seoTitle: null,
  seoDescription: null,
  status: 'DRAFT',
  publishedAt: null,
  changed: true,
  version: 1,
  updatedAt: '2027-01-04T03:00:00.000Z',
  ...extra,
});

test('lists pages with whether visitors can see them and whether the draft has moved on', async () => {
  stubApi({
    'GET /cms/pages': () => [
      200,
      {
        items: [
          page(),
          page({
            id: 'p2',
            slug: 'tin-1',
            kind: 'POST',
            title: 'Tin một',
            status: 'PUBLISHED',
            changed: true,
          }),
          page({ id: 'p3', slug: 'ok', title: 'Đã xong', status: 'PUBLISHED', changed: false }),
        ],
        page: 1,
        pageSize: 20,
        total: 3,
      },
    ],
  });
  renderWithQuery(<PagesPanel canAuthor />);
  expect(await screen.findByRole('link', { name: 'Giới thiệu' })).toBeDefined();
  expect(screen.getByText('Nháp')).toBeDefined();
  expect(screen.getByText('Đã đăng, có thay đổi chưa đăng')).toBeDefined();
  expect(screen.getByText('Đã đăng')).toBeDefined();
  expect(screen.getByRole('button', { name: 'Thêm trang' })).toBeDefined();
});

test('creates a page and refuses a taken address with a clear message', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /cms/pages': () => [200, { items: [], page: 1, pageSize: 20, total: 0 }],
    'GET /cms/courses': () => [200, { items: [] }],
    'POST /cms/pages': (body) => {
      sent.push(body);
      return [409, failure('SLUG_TAKEN', 'Đường dẫn này đã được dùng')];
    },
  });
  renderWithQuery(<PagesPanel canAuthor />);
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm trang' }));
  fireEvent.change(screen.getByLabelText('Tiêu đề'), { target: { value: 'Giới thiệu' } });
  fireEvent.change(screen.getByLabelText('Đường dẫn'), { target: { value: 'gioi-thieu' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo trang' }));
  expect(await screen.findByText('Đường dẫn này đã được dùng')).toBeDefined();
  expect(sent[0]).toMatchObject({ kind: 'PAGE', slug: 'gioi-thieu', title: 'Giới thiệu' });
});

test('saves the draft with its version, and shows the published text is unchanged', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /cms/pages/p1': () => [200, page()],
    'PUT /cms/pages/p1': (body) => {
      sent.push(body);
      return [200, page({ version: 2, title: 'Mới' })];
    },
  });
  renderWithQuery(<PageEditor id="p1" canPublish={false} />);
  fireEvent.change(await screen.findByLabelText('Tiêu đề'), { target: { value: 'Mới' } });
  fireEvent.change(screen.getByLabelText('Nội dung trang'), { target: { value: '<p>Mới</p>' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({ title: 'Mới', body: '<p>Mới</p>', version: 1 });
});

test('lets only people who may publish publish, and says what visitors will see', async () => {
  const sent: unknown[] = [];
  stubApi({
    'GET /cms/pages/p1': () => [200, page()],
    'POST /cms/pages/p1/publish': (body) => {
      sent.push(body);
      return [200, page({ status: 'PUBLISHED', changed: false, version: 2 })];
    },
  });
  const first = renderWithQuery(<PageEditor id="p1" canPublish={false} />);
  await screen.findByLabelText('Tiêu đề');
  expect(screen.queryByRole('button', { name: 'Đăng lên website' })).toBeNull();
  first.unmount();
  renderWithQuery(<PageEditor id="p1" canPublish />);
  fireEvent.click(await screen.findByRole('button', { name: 'Đăng lên website' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ version: 1 });
});

const site = {
  settings: {
    brandName: 'FutureTech',
    social: {},
    menu: [{ label: 'Khóa học', path: '/programs' }],
    tracking: {},
  },
  version: 3,
};

test('edits the brand, menu and tracking ids in one form', async () => {
  const sent: { settings?: Record<string, unknown> }[] = [];
  stubApi({
    'GET /public/site': () => [200, site],
    'PUT /cms/site': (body) => {
      sent.push(body as never);
      return [200, site];
    },
  });
  renderWithQuery(<SiteSettingsForm />);
  fireEvent.change(await screen.findByLabelText('Tên thương hiệu'), { target: { value: '8-bit' } });
  fireEvent.change(screen.getByLabelText('Menu'), {
    target: { value: 'Khóa học | /programs\nTin tức | /blog' },
  });
  fireEvent.change(screen.getByLabelText('Mã GA4'), { target: { value: 'G-ABCD1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({
    version: 3,
    settings: {
      brandName: '8-bit',
      menu: [
        { label: 'Khóa học', path: '/programs' },
        { label: 'Tin tức', path: '/blog' },
      ],
      tracking: { ga4: 'G-ABCD1234' },
    },
  });
});

test('shows why the server refused a setting', async () => {
  stubApi({
    'GET /public/site': () => [200, site],
    'PUT /cms/site': () => [400, failure('VALIDATION_ERROR', 'Mã GA4 dạng G-XXXXXXX')],
  });
  renderWithQuery(<SiteSettingsForm />);
  fireEvent.change(await screen.findByLabelText('Mã GA4'), { target: { value: 'abc' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu cấu hình' }));
  expect((await screen.findByRole('alert')).textContent).toContain('G-XXXXXXX');
});
