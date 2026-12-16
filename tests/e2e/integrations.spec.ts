import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible } from './support';

test('an administrator checks, imports and re-imports students, and reads the progress report', async ({
  page,
}) => {
  test.slow();
  const run = randomUUID().slice(0, 8);
  const phone = `09${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
  const csv = [
    'ma_ngoai,ho_ten,ngay_sinh,truong,khoi_lop,ten_phu_huynh,sdt_phu_huynh,email_phu_huynh,quan_he',
    `P-${run}-1,Bé Một ${run},15/03/2015,Trường A,3,Mẹ Một,${phone},,me`,
    `P-${run}-2,Bé Hai ${run},2016-07-01,,,,,,`,
  ].join('\n');
  const bad = `${csv}\nP-${run}-3,Bé Ba ${run},không phải ngày,,,,,,`;
  const upload = (text: string) =>
    page.getByLabel('Tệp CSV').setInputFiles({
      name: 'hoc-vien.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(text),
    });

  await becomeAdmin(page, run);
  await createBranch(page, run);
  await page.goto('/staff/imports');
  await expect(page.getByRole('heading', { name: 'Nhập và xuất dữ liệu' })).toBeVisible();
  await page.getByLabel('Nguồn dữ liệu').fill(`e2e-${run}`);
  await page.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });

  // A wrong row blocks the real import and writes nothing.
  await upload(bad);
  await page.getByRole('button', { name: 'Nhập thật' }).click();
  await expect(page.getByText('Chưa ghi gì: 1 dòng lỗi')).toBeVisible();
  await expect(page.getByText('Ngày sinh không hợp lệ')).toBeVisible();
  await expectAccessible(page);

  await upload(csv);
  await page.getByRole('button', { name: 'Chạy thử' }).click();
  await expect(page.getByText('Chạy thử: sẽ tạo 2, đã có 0')).toBeVisible();
  await page.getByRole('button', { name: 'Nhập thật' }).click();
  await expect(page.getByText('Đã nhập: tạo 2, đã có 0')).toBeVisible();

  // The same file again adds nothing.
  await page.getByRole('button', { name: 'Nhập thật' }).click();
  await expect(page.getByText('Đã nhập: tạo 0, đã có 2')).toBeVisible();

  await page.goto('/staff/students');
  await page.getByLabel('Tìm học viên').fill(`Bé Một ${run}`);
  await expect(page.getByText(`Bé Một ${run}`)).toBeVisible();
  await expect(page.getByText(`Bé Hai ${run}`)).toHaveCount(0);

  await page.goto('/staff/reports');
  await expect(page.getByRole('heading', { name: 'Báo cáo tiến độ học tập' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Tiến độ theo lớp' }).or(page.getByText('Chưa có lớp nào')),
  ).toBeVisible();
  await expectAccessible(page);
});
