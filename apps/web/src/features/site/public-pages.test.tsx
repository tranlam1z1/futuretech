import type { BlockKind, BlockView } from '@futuretech/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import AboutPage from '../../app/(site)/about/page';
import SectionPage from '../../app/(site)/c/[section]/page';
import ContactPage from '../../app/(site)/contact/page';
import { BlockCard } from '../../components/block-card';
import { translator } from '../../lib/i18n';
import { renderWithQuery } from '../../test/render';
import { FacebookFeed, TikTokFeed } from './facebook-feed';

/** The pages are server components reading the public API; their reads are replaced here. */
const api = vi.hoisted(() => ({
  site: {} as Record<string, unknown>,
  blocks: {} as Partial<Record<string, BlockView[]>>,
  branches: [] as { code: string; name: string; address: string | null }[],
}));

vi.mock('../../lib/locale', () => ({ getT: async () => translator('vi') }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
vi.mock('../../lib/public-api', () => ({
  getSite: async () => api.site,
  getBlocks: async (kind: BlockKind) => ({ items: api.blocks[kind] ?? [] }),
  getBranches: async () => ({ items: api.branches }),
  getPage: async () => null,
  listPages: async () => ({ items: [] }),
  getTrialSlots: async () => null,
  getSchedule: async () => null,
  siteUrl: () => 'http://localhost:3000',
}));

let n = 0;
const block = (extra: Partial<BlockView>): BlockView => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  kind: 'GALLERY',
  title: 'Khối',
  body: '',
  link: null,
  path: null,
  mediaId: null,
  mediaType: null,
  mediaAlt: null,
  mediaFolder: null,
  sort: 0,
  published: true,
  startsAt: null,
  endsAt: null,
  version: 1,
  ...extra,
});
const site = (extra: object = {}) => ({
  brandName: '8-bit',
  tagline: 'Học công nghệ từ 5 tuổi',
  phone: null,
  email: null,
  address: null,
  mapUrl: null,
  social: {},
  menu: [],
  footerText: null,
  tracking: {},
  ...extra,
});

beforeEach(() => {
  api.site = site();
  api.blocks = {};
  api.branches = [];
});

test('WEB-02: the about page shows the tagline, teachers, facilities and partners', async () => {
  api.blocks = {
    TEACHER: [block({ kind: 'TEACHER', title: 'Thầy Đức', body: 'Kỹ sư robot' })],
    GALLERY: [block({ title: 'Phòng lab' })],
    PARTNER: [block({ kind: 'PARTNER', title: 'LEGO Education' })],
  };
  renderWithQuery(await AboutPage());
  expect(screen.getByRole('heading', { level: 1, name: 'Giới thiệu 8-bit' })).toBeDefined();
  expect(screen.getByText('Học công nghệ từ 5 tuổi')).toBeDefined();
  const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(headings).toHaveLength(3);
  expect(screen.getByText('Thầy Đức')).toBeDefined();
  expect(screen.getByText('Kỹ sư robot')).toBeDefined();
  expect(screen.getByText('Phòng lab')).toBeDefined();
  expect(screen.getByText('LEGO Education')).toBeDefined();
});

test('WEB-02: an empty section is left out rather than shown empty', async () => {
  api.blocks = { TEACHER: [block({ kind: 'TEACHER', title: 'Cô Mai' })] };
  renderWithQuery(await AboutPage());
  expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
});

test('WEB-07: a YouTube or TikTok link becomes an embedded player with only the video id', () => {
  renderWithQuery(
    <>
      <BlockCard
        block={block({ title: 'Clip YouTube', link: 'https://youtu.be/dQw4w9WgXcQ?t=5' })}
      />
      <BlockCard
        block={block({
          title: 'Clip TikTok',
          link: 'https://www.tiktok.com/@thayduc8bit/video/7212345678901234567?lang=vi',
        })}
      />
    </>,
  );
  expect(screen.getByTitle('Clip YouTube').getAttribute('src')).toBe(
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  );
  expect(screen.getByTitle('Clip TikTok').getAttribute('src')).toBe(
    'https://www.tiktok.com/player/v1/7212345678901234567',
  );
  expect(screen.queryByRole('link')).toBeNull();
});

test('WEB-07: any other link stays a link, never a frame', () => {
  renderWithQuery(
    <BlockCard block={block({ title: 'Lạ', link: 'https://evil.example/watch?v=dQw4w9WgXcQ' })} />,
  );
  expect(document.querySelector('iframe')).toBeNull();
  expect(screen.getByRole('link', { name: 'Xem thêm' }).getAttribute('href')).toBe(
    'https://evil.example/watch?v=dQw4w9WgXcQ',
  );
});

test('WEB-07: an uploaded MP4 plays in a video element', () => {
  const mediaId = '00000000-0000-4000-8000-00000000abcd';
  renderWithQuery(<BlockCard block={block({ mediaId, mediaType: 'video/mp4' })} />);
  expect(document.querySelector('video')?.getAttribute('src')).toBe(
    `/api/v1/public/media/${mediaId}`,
  );
});

test('WEB-07: the gallery groups photos and videos by album', async () => {
  api.blocks = {
    GALLERY: [
      block({ title: 'Ảnh 1', mediaFolder: 'Ngày hội 2026' }),
      block({ title: 'Video', link: 'https://youtu.be/dQw4w9WgXcQ', mediaFolder: 'Ngày hội 2026' }),
      block({ title: 'Ảnh 2', mediaFolder: 'Trại hè' }),
    ],
  };
  renderWithQuery(await SectionPage({ params: Promise.resolve({ section: 'gallery' }) }));
  const albums = screen.getAllByRole('heading', { level: 2 });
  expect(albums.map((h) => h.textContent)).toEqual(['Ngày hội 2026', 'Trại hè']);
  const first = albums[0]!.closest('section')!;
  expect(within(first).getByText('Ảnh 1')).toBeDefined();
  expect(within(first).getByTitle('Video')).toBeDefined();
  expect(within(first).queryByText('Ảnh 2')).toBeNull();
});

test('WEB-12: the contact page offers hotline, Zalo, Messenger, a map and directions', async () => {
  api.site = site({
    phone: '0912 345 678',
    address: '1 Lê Lợi, Huế',
    mapUrl: 'https://maps.app.goo.gl/abc',
    social: { zalo: 'https://zalo.me/0912345678', messenger: 'https://m.me/8bit' },
  });
  api.branches = [{ code: 'B1', name: 'Cơ sở Bắc', address: '2 Hùng Vương, Huế' }];
  renderWithQuery(await ContactPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole('link', { name: 'Gọi hotline' }).getAttribute('href')).toBe(
    'tel:0912345678',
  );
  const zalo = screen.getByRole('link', { name: 'Nhắn Zalo' });
  expect(zalo.getAttribute('href')).toBe('https://zalo.me/0912345678');
  expect(zalo.getAttribute('rel')).toContain('noopener');
  expect(screen.getByRole('link', { name: 'Nhắn Messenger' }).getAttribute('href')).toBe(
    'https://m.me/8bit',
  );
  expect(screen.getByTitle('Bản đồ trung tâm').getAttribute('src')).toBe(
    `https://www.google.com/maps?q=${encodeURIComponent('1 Lê Lợi, Huế')}&output=embed`,
  );
  expect(screen.getByRole('link', { name: 'Xem bản đồ' }).getAttribute('href')).toBe(
    'https://maps.app.goo.gl/abc',
  );
  expect(screen.getByRole('link', { name: 'Chỉ đường' }).getAttribute('href')).toBe(
    `https://www.google.com/maps?q=${encodeURIComponent('2 Hùng Vương, Huế')}`,
  );
  // The branches feed the form.
  expect(screen.getByRole('button', { name: 'Gửi đăng ký' })).toBeDefined();
});

test('WEB-12: without contact settings there are no empty buttons, and the form says call us', async () => {
  renderWithQuery(await ContactPage({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole('link')).toBeNull();
  expect(document.querySelector('iframe')).toBeNull();
  expect(screen.getByText(/chưa mở nhận đăng ký trực tuyến/)).toBeDefined();
});

test('WEB-24: the Fanpage and TikTok feeds load only when the visitor asks', async () => {
  api.site = site({
    social: {
      facebook: 'https://www.facebook.com/8bit.edu',
      tiktok: 'https://www.tiktok.com/@thayduc8bit',
    },
  });
  renderWithQuery(await ContactPage({ searchParams: Promise.resolve({}) }));
  expect(document.querySelector('iframe')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Xem bài đăng trên Fanpage/ }));
  expect(screen.getByTitle('Bài đăng trên Fanpage').getAttribute('src')).toContain(
    `href=${encodeURIComponent('https://www.facebook.com/8bit.edu')}`,
  );
  fireEvent.click(screen.getByRole('button', { name: /Xem video TikTok/ }));
  expect(screen.getByTitle('Video trên TikTok').getAttribute('src')).toBe(
    'https://www.tiktok.com/embed/@thayduc8bit',
  );
});

test('WEB-24: a TikTok link without a profile shows no feed', () => {
  renderWithQuery(
    <>
      <TikTokFeed url="https://vt.tiktok.com/ZSabc/" />
      <FacebookFeed url="https://www.facebook.com/8bit.edu" />
    </>,
  );
  expect(screen.queryByRole('button', { name: /TikTok/ })).toBeNull();
  expect(screen.getByRole('button', { name: /Fanpage/ })).toBeDefined();
});
