import { expect, test } from '@playwright/test';
import { randomInt, randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

test('staff register a child; the parent and the child then sign in', async ({ page, browser }) => {
  test.slow(); // three people, three browser sessions
  const run = randomUUID().slice(0, 8);
  const childName = `Bé ${run}`;
  const phone = `09${randomInt(10_000_000, 99_999_999)}`;

  await becomeAdmin(page, run);
  await createBranch(page, run);

  await page.getByRole('navigation').getByRole('link', { name: 'Học viên' }).click();
  await page.getByRole('button', { name: 'Thêm học viên' }).click();
  await page.getByLabel('Họ tên', { exact: true }).fill(childName);
  await page.getByLabel('Ngày sinh').fill('2016-05-20');
  await page.getByLabel('Cơ sở chính').selectOption({ label: `Cơ sở ${run}` });
  await page.getByRole('button', { name: 'Tạo hồ sơ' }).click();
  await expect(page.getByRole('heading', { name: childName })).toBeVisible();

  await page.getByRole('button', { name: 'Thêm phụ huynh' }).click();
  await page.getByLabel('Số điện thoại').fill(phone);
  await page.getByLabel('Tên phụ huynh').fill(`Mẹ ${run}`);
  await page.getByRole('button', { name: 'Thêm', exact: true }).click();
  await page.getByRole('button', { name: `Xác minh Mẹ ${run}` }).click();
  await page.getByRole('button', { name: 'Đã đối chiếu, xác minh' }).click();
  await page.getByRole('button', { name: `Cấp tài khoản cho Mẹ ${run}` }).click();
  await page.getByRole('button', { name: 'Cấp tài khoản', exact: true }).click();
  const temporary = await page.getByTestId('temporary-password').innerText();
  await page.getByRole('button', { name: 'Đã ghi lại' }).click();

  await page.getByRole('button', { name: 'Tạo mã đăng nhập' }).click();
  const code = await page.getByTestId('sign-in-code').innerText();
  await expect(page.getByRole('img', { name: `Mã QR đăng nhập của ${childName}` })).toBeVisible();
  await expectAccessible(page);

  const parent = await (await browser.newContext()).newPage();
  await parent.goto('/parent');
  await expect(parent).toHaveURL('/login');
  await signIn(parent, phone, temporary);
  await parent.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await parent.getByLabel('Mật khẩu mới', { exact: true }).fill(`parent-pass-${run}`);
  await parent.getByLabel('Nhập lại mật khẩu mới').fill(`parent-pass-${run}`);
  await parent.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(parent).toHaveURL('/parent');
  await expect(parent.getByRole('heading', { name: childName })).toBeVisible();
  await expectAccessible(parent);

  const child = await (await browser.newContext()).newPage();
  await child.goto(`/student/enter#${code}`); // what the QR opens
  await expect(child.getByLabel('Mã của em')).toHaveValue(code);
  await expectAccessible(child);
  await child.getByRole('button', { name: 'Vào lớp' }).click();
  await expect(child).toHaveURL('/student');
  await expect(child.getByRole('heading', { name: childName })).toBeVisible();
  await expectAccessible(child);

  // Revoking signs the child out at the next request.
  await page.getByRole('button', { name: 'Thu hồi mã và đăng xuất học viên' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã thu hồi' })).toBeVisible();
  await child.reload();
  await expect(child).toHaveURL('/student/enter');
});
