import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';

/** Independent TOTP implementation: an authenticator app stand-in. */
export function authenticatorCode(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => Number.parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac('sha1', key).update(counter).digest();
  const value = mac.readUInt32BE(mac[mac.length - 1]! & 0x0f) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, '0');
}

export async function expectAccessible(page: Page) {
  // Colour transitions in flight make axe read blended colours.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

/** Creates a real administrator with the operator command, against the running database. */
export function createAdmin(email: string): string {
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

export const signIn = async (page: Page, identifier: string, password: string) => {
  await page.getByLabel('Email hoặc số điện thoại').fill(identifier);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
};

/** A new administrator who has set a password and a second factor; lands on /staff. */
export async function becomeAdmin(page: Page, run: string) {
  const email = `e2e-admin-${run}@example.test`;
  const temporary = createAdmin(email);
  const password = `e2e-password-${run}`;
  await page.goto('/login');
  await signIn(page, email, temporary);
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
}

export async function createBranch(page: Page, run: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Cơ sở', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm cơ sở' }).click();
  await page.getByLabel('Mã cơ sở').fill(`E2E-${run}`);
  await page.getByLabel('Tên cơ sở').fill(`Cơ sở ${run}`);
  await page.getByRole('button', { name: 'Tạo cơ sở' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}
