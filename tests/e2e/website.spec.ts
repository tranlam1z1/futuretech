import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible } from './support';

test('an administrator publishes a page; a visitor reads it and sends the sign-up form', async ({
  page,
  browser,
}) => {
  test.slow();
  const run = randomUUID().slice(0, 8);
  const title = `Giới thiệu ${run}`;
  const slug = `gioi-thieu-${run}`;
  const parent = `Phụ huynh ${run}`;

  await becomeAdmin(page, run);
  await createBranch(page, run);
  await page.getByRole('navigation').getByRole('link', { name: 'Website' }).click();
  await page.getByRole('button', { name: 'Thêm trang' }).click();
  await page.getByLabel('Tiêu đề', { exact: true }).fill(title);
  await page.getByLabel('Đường dẫn').fill(slug);
  await page.getByRole('button', { name: 'Tạo trang' }).click();
  await page.getByRole('textbox', { name: 'Nội dung bài học' }).fill('Chúng tôi dạy robot cho trẻ');
  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(page.getByText(/Nháp/)).toBeVisible();

  // A draft is not on the website.
  const visitor = await (await browser.newContext()).newPage();
  expect((await visitor.goto(`/p/${slug}`))?.status()).toBe(404);

  await page.getByRole('button', { name: 'Đăng lên website' }).click();
  await expect(page.getByRole('link', { name: 'Xem trên website' })).toBeVisible();
  await visitor.goto(`/p/${slug}`);
  await expect(visitor.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(visitor.getByText('Chúng tôi dạy robot cho trẻ')).toBeVisible();
  await expectAccessible(visitor);

  // The sign-up form becomes a lead of the branch, with the campaign kept.
  await visitor.goto(`/contact?utm_source=e2e&utm_campaign=c-${run}`);
  await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible();
  // The settings test may have switched tracking on: the banner would sit over the form.
  const decline = visitor.getByRole('button', { name: 'Từ chối' });
  await decline
    .waitFor({ state: 'visible', timeout: 3000 })
    .then(() => decline.click())
    .catch(() => undefined);
  await visitor.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });
  await visitor.getByLabel('Họ tên phụ huynh').fill(parent);
  await visitor
    .getByLabel('Số điện thoại', { exact: true })
    .fill(`09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`);
  await visitor.getByLabel(/Tôi đồng ý để trung tâm liên hệ/).check();
  await expectAccessible(visitor);
  await visitor.getByRole('button', { name: 'Gửi đăng ký' }).click();
  await expect(visitor.getByText(/Cảm ơn/)).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Tuyển sinh' }).click();
  await page.getByLabel('Tìm lead').fill(parent);
  await page.getByRole('link', { name: new RegExp(parent) }).click();
  await expect(page.getByText(`Chiến dịch: e2e / c-${run}`)).toBeVisible();

  // Taking the page down hides it again.
  await page.goto('/staff/cms');
  await page.getByRole('link', { name: title }).click();
  await page.getByRole('button', { name: 'Gỡ khỏi website' }).click();
  await expect(page.getByText(/Nháp/)).toBeVisible();
  expect((await visitor.goto(`/p/${slug}`))?.status()).toBe(404);
});

test('site settings and cookie consent decide what a visitor’s browser loads', async ({
  page,
  browser,
}, testInfo) => {
  // The settings are one record shared by every run: only one project edits it.
  test.skip(testInfo.project.name !== 'desktop', 'one shared settings record');
  test.slow();
  const run = randomUUID().slice(0, 8);
  const brand = `Marque ${run}`;

  await becomeAdmin(page, run);
  await page.goto('/staff/cms/site');
  await page.getByLabel('Tên thương hiệu').fill(brand);
  await page.getByLabel('Menu').fill('Về chúng tôi | /p/ve-chung-toi');
  await page.getByLabel('Mã GA4').fill('G-E2E12345');
  await page.getByRole('button', { name: 'Lưu cấu hình' }).click();
  await expect(page.getByText('Đã lưu cấu hình.')).toBeVisible();

  const open = async () => {
    const context = await browser.newContext();
    await context.route('**/googletagmanager.com/**', (route) => route.abort());
    const visitor = await context.newPage();
    await visitor.goto('/');
    return visitor;
  };
  const tags = (visitor: Awaited<ReturnType<typeof open>>) =>
    visitor.locator('script[src*="googletagmanager.com/gtag"]');

  const refuser = await open();
  await expect(refuser.getByRole('link', { name: brand })).toBeVisible();
  await expect(refuser.getByRole('link', { name: 'Về chúng tôi' })).toBeVisible();
  await expect(refuser.getByRole('region', { name: 'Cookie' })).toBeVisible();
  await expect(tags(refuser)).toHaveCount(0);
  await expectAccessible(refuser);
  await refuser.getByRole('button', { name: 'Từ chối' }).click();
  await refuser.reload();
  await expect(refuser.getByRole('region', { name: 'Cookie' })).toHaveCount(0);
  await expect(tags(refuser)).toHaveCount(0);

  const accepter = await open();
  await accepter.getByRole('button', { name: 'Đồng ý' }).click();
  await expect(tags(accepter)).toHaveCount(1);
  expect(await tags(accepter).getAttribute('src')).toContain('id=G-E2E12345');
});
