import { fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import LeadsPage from '../../app/staff/leads/page';
import { renderWithQuery, stubApi } from '../../test/render';
import { LeadForm } from './lead-form';

// The board and the rules have their own tests; here only what the page adds.
vi.mock('../crm/lead-board', () => ({ LeadBoard: () => <p>Bảng lead</p> }));
vi.mock('../crm/routing-rules', () => ({ RoutingRulesSection: () => <p>Luật phân lead</p> }));

afterEach(() => {
  delete (window as { grecaptcha?: unknown }).grecaptcha;
});

const me = (permissions: string[]) => () =>
  [200, { id: 'u', name: 'A', roles: [], permissions, nextStep: null }] as [number, unknown];

test('WEB-32: a manager downloads the form data as CSV or Excel', async () => {
  stubApi({ 'GET /auth/me': me(['leads:read', 'leads:assign', 'leads:work']) });
  renderWithQuery(<LeadsPage />);
  const csv = await screen.findByRole('link', { name: 'Tải danh sách lead (CSV)' });
  expect(csv.getAttribute('href')).toBe('/api/v1/lead-export');
  expect(screen.getByRole('link', { name: 'Tải bản Excel' }).getAttribute('href')).toBe(
    '/api/v1/lead-export.xlsx',
  );
  expect(screen.getByText('Luật phân lead')).toBeDefined();
});

test('WEB-32: an officer who cannot assign leads sees no download', async () => {
  stubApi({ 'GET /auth/me': me(['leads:read', 'leads:work']) });
  renderWithQuery(<LeadsPage />);
  expect(await screen.findByText('Bảng lead')).toBeDefined();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText('Luật phân lead')).toBeNull();
});

test('WEB-32: with a reCAPTCHA key, the form sends Google’s token for the “lead” action', async () => {
  const sent: { captchaToken?: string }[] = [];
  const execute = vi.fn(async () => 'token-123');
  (window as { grecaptcha?: unknown }).grecaptcha = {
    ready: (run: () => void) => run(),
    execute,
  };
  stubApi({
    'GET /public/keys': () => [200, { captcha: 'site-key', push: null }],
    'POST /public/leads': (body) => {
      sent.push(body as { captchaToken?: string });
      return [202, { ok: true }];
    },
  });
  renderWithQuery(<LeadForm branches={[{ code: 'B1', name: 'Cơ sở Bắc' }]} />);
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý/));
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));
  expect(await screen.findByText(/Cảm ơn/)).toBeDefined();
  expect(execute).toHaveBeenCalledWith('site-key', { action: 'lead' });
  expect(sent[0]?.captchaToken).toBe('token-123');
});

test('WEB-32: without a key the form is still sent, with no token', async () => {
  const sent: { captchaToken?: string }[] = [];
  stubApi({
    'GET /public/keys': () => [200, { captcha: null, push: null }],
    'POST /public/leads': (body) => {
      sent.push(body as { captchaToken?: string });
      return [202, { ok: true }];
    },
  });
  renderWithQuery(<LeadForm branches={[{ code: 'B1', name: 'Cơ sở Bắc' }]} />);
  fireEvent.change(screen.getByLabelText('Họ tên phụ huynh'), { target: { value: 'Chị Lan' } });
  fireEvent.change(screen.getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByLabelText(/Tôi đồng ý/));
  fireEvent.click(screen.getByRole('button', { name: 'Gửi đăng ký' }));
  expect(await screen.findByText(/Cảm ơn/)).toBeDefined();
  expect(sent[0]?.captchaToken).toBeUndefined();
});
