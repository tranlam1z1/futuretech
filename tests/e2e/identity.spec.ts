import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

test('an administrator sets up a branch and an account, then locks it', async ({ page }) => {
  const run = randomUUID().slice(0, 8);
  const staffEmail = `e2e-staff-${run}@example.test`;
  await page.goto('/staff/settings');
  await expect(page).toHaveURL('/login');
  await becomeAdmin(page, run);
  await createBranch(page, run);

  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm tài khoản' }).click();
  await page.getByLabel('Họ tên', { exact: true }).fill(`Giáo viên ${run}`);
  await page.getByLabel('Email', { exact: true }).fill(staffEmail);
  await page.getByLabel('Vai trò', { exact: true }).selectOption('TEACHER');
  await page.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const staffPassword = await page.getByTestId('temporary-password').innerText();
  await page.getByRole('button', { name: 'Đã ghi lại' }).click();

  await page.getByLabel('Tìm tài khoản').fill(staffEmail);
  await page.getByRole('button', { name: `Khóa Giáo viên ${run}` }).click();
  await expect(page.getByRole('dialog')).toContainText(`Giáo viên ${run}`);
  await page.getByRole('button', { name: 'Khóa tài khoản' }).click();
  await expect(page.getByRole('cell', { name: 'Đã khóa' })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Nhật ký' }).click();
  await expect(page.getByRole('cell', { name: 'Khóa tài khoản' }).first()).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');
  await signIn(page, staffEmail, staffPassword);
  await expect(page.getByRole('alert').filter({ hasText: 'không đúng' })).toBeVisible();
});
