import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { failure, renderWithQuery, stubApi } from '../../test/render';
import { ConsentTracking } from './consent-tracking';
import { LeadForm } from './lead-form';

beforeEach(() => {
  localStorage.clear();
  document.head.querySelectorAll('script[data-tracking]').forEach((s) => s.remove());
  vi.clearAllMocks();
});

const scripts = () => [...document.head.querySelectorAll('script[data-tracking]')];

test('says nothing and loads nothing when no tracking id is set', () => {
  renderWithQuery(<ConsentTracking tracking={{}} />);
  expect(screen.queryByRole('region', { name: 'Cookie' })).toBeNull();
  expect(scripts()).toHaveLength(0);
});

test('asks first and loads the tools only after the visitor agrees', () => {
  renderWithQuery(<ConsentTracking tracking={{ ga4: 'G-ABCD1234', metaPixel: '12345678901' }} />);
  expect(screen.getByRole('region', { name: 'Cookie' })).toBeDefined();
  expect(scripts()).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Đồng ý' }));
  expect(screen.queryByRole('region', { name: 'Cookie' })).toBeNull();
  const text = scripts()
    .map((s) => s.getAttribute('src') ?? s.textContent)
    .join('\n');
  expect(text).toContain('googletagmanager.com/gtag/js?id=G-ABCD1234');
  expect(text).toContain('12345678901');
  expect(localStorage.getItem('ft_cookie_consent')).toBe('granted');
});

test('loads nothing when the visitor says no, and does not ask again', () => {
  renderWithQuery(<ConsentTracking tracking={{ ga4: 'G-ABCD1234' }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
  expect(scripts()).toHaveLength(0);
  expect(localStorage.getItem('ft_cookie_consent')).toBe('denied');
});

test('remembers an earlier choice', () => {
  localStorage.setItem('ft_cookie_consent', 'granted');
  renderWithQuery(<ConsentTracking tracking={{ gtm: 'GTM-ABC123' }} />);
  expect(screen.queryByRole('region', { name: 'Cookie' })).toBeNull();
  expect(
    scripts()
      .map((s) => s.textContent)
      .join(''),
  ).toContain('GTM-ABC123');
});

const branches = [
  { code: 'B1', name: 'Cơ sở Bắc', address: null },
  { code: 'B2', name: 'Cơ sở Nam', address: null },
];

test('sends the family’s request with consent, the campaign from the address, and an empty trap', async () => {
  window.history.pushState({}, '', '/contact?utm_source=facebook&utm_campaign=he-2027');
  const sent: unknown[] = [];
  stubApi({
    'POST /public/leads': (body) => {
      sent.push(body);
      return [202, { ok: true }];
    },
  });
  renderWithQuery(<LeadForm branches={branches} />);
  fireEvent.change(screen.getByLabelText('Cơ sở'), { target: { value: 'B2' } });
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý/));
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));
  expect(await screen.findByText(/Cảm ơn/)).toBeDefined();
  expect(sent[0]).toMatchObject({
    branchCode: 'B2',
    parentName: 'Chị Lan',
    phone: '0912345678',
    consent: true,
    utm: { source: 'facebook', campaign: 'he-2027' },
  });
  expect((sent[0] as { website?: string }).website ?? '').toBe('');
});

test('does not send without consent', () => {
  const calls = stubApi({});
  renderWithQuery(<LeadForm branches={branches} />);
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));
  expect(calls()).toEqual([]);
});

test('says plainly when the server refuses', async () => {
  stubApi({
    'POST /public/leads': () => [
      429,
      failure('RATE_LIMITED', 'Thao tác quá nhanh, vui lòng thử lại sau'),
    ],
  });
  renderWithQuery(<LeadForm branches={branches} />);
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý/));
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));
  expect((await screen.findByRole('alert')).textContent).toContain('quá nhanh');
});
