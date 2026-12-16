import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible } from './support';

test('an administrator reads the dashboard; empty data shows N/A and no revenue yet', async ({
  page,
}) => {
  test.slow();
  const run = randomUUID().slice(0, 8);
  await becomeAdmin(page, run);
  await createBranch(page, run);
  await page.goto('/staff/dashboard');
  await expect(page.getByRole('heading', { name: 'Điều hành' })).toBeVisible();
  await page.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });
  await expect(page.getByText('Tỷ lệ chuyển đổi')).toBeVisible();
  await expect(page.getByText('N/A').first()).toBeVisible();
  await expect(page.getByText('Chưa có dữ liệu', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Chưa có lead trong kỳ').first()).toBeVisible();
  await expectAccessible(page);
});
