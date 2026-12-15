import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

/** Independent TOTP implementation: an authenticator app stand-in. */
function authenticatorCode(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const value = mac.readUInt32BE(mac[mac.length - 1]! & 0x0f) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, '0');
}

async function expectAccessible(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

/** Creates a real administrator with the operator command, against the running database. */
function createAdmin(email: string): string {
  const output = execFileSync(
    process.execPath,
    [
      'packages/backend-core/dist/identity/cli/create-admin.js',
      '--name',
      'E2E Admin',
      '--email',
      email,
    ],
    { encoding: 'utf8' },
  );
  return output.match(/: (\S+)/)![1]!;
}

const signIn = async (page: Page, identifier: string, password: string) => {
  await page.getByLabel('Email hoặc số điện thoại').fill(identifier);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
};

test('an administrator sets up a branch and an account, then locks it', async ({ page }) => {
  const run = randomUUID().slice(0, 8);
  const adminEmail = `e2e-admin-${run}@example.test`;
  const staffEmail = `e2e-staff-${run}@example.test`;
  const temporary = createAdmin(adminEmail);
  const password = `e2e-password-${run}`;

  await page.goto('/staff/settings');
  await expect(page).toHaveURL('/login');
  await signIn(page, adminEmail, temporary);

  await page.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill(password);
  await page.getByLabel('Nhập lại mật khẩu mới').fill(password);
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();

  await page.getByRole('button', { name: 'Bắt đầu thiết lập' }).click();
  const secret = await page.getByTestId('totp-secret').innerText();
  await expectAccessible(page);
  await page.getByLabel('Mã xác thực').fill(authenticatorCode(secret));
  await page.getByRole('button', { name: 'Bật xác thực hai bước' }).click();
  await page.getByRole('button', { name: 'Tôi đã lưu mã' }).click();

  await expect(page).toHaveURL('/staff');
  await page.getByRole('navigation').getByRole('link', { name: 'Cài đặt' }).click();

  await page.getByRole('button', { name: 'Cơ sở', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm cơ sở' }).click();
  await page.getByLabel('Mã cơ sở').fill(`E2E-${run}`);
  await page.getByLabel('Tên cơ sở').fill(`Cơ sở ${run}`);
  await page.getByRole('button', { name: 'Tạo cơ sở' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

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
