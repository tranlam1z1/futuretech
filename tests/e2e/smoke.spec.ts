import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of ['/', '/login', '/teacher', '/student', '/parent', '/status']) {
  test(`${path}: renders, fits the viewport, no serious accessibility violation`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
}

test('every navigation link is fully visible without scrolling', async ({ page }) => {
  await page.goto('/parent');
  for (const link of await page.getByRole('navigation').getByRole('link').all()) {
    await expect(link).toBeInViewport({ ratio: 1 });
  }
});

test('web shows real dependency health through the /api proxy', async ({ page }) => {
  await page.goto('/status');
  await expect(page.getByText('Hoạt động', { exact: true })).toHaveCount(3);
});

test('unknown page offers a way home', async ({ page }) => {
  await page.goto('/khong-ton-tai');
  await page.getByRole('link', { name: 'Về trang chủ' }).click();
  await expect(page).toHaveURL('/');
});
