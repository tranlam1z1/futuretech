import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

test('admissions staff take a lead from the website form to a recorded call', async ({
  page,
  browser,
}) => {
  test.slow(); // two people, two browser sessions
  const run = randomUUID().slice(0, 8);
  const email = `e2e-admissions-${run}@example.test`;
  const staffName = `TS ${run}`;
  const phone = `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const parent = `Chị ${run}`;
  const imported = `Anh ${run}`;
  const importedPhone = `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

  await becomeAdmin(page, run);
  await createBranch(page, run);
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm tài khoản' }).click();
  await page.getByLabel('Họ tên', { exact: true }).fill(staffName);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Vai trò', { exact: true }).selectOption('ADMISSIONS');
  await page.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const temporary = await page.getByTestId('temporary-password').innerText();
  await page.getByRole('button', { name: 'Đã ghi lại' }).click();

  // The website form is public: a family sends it, and sending it twice changes nothing.
  const form = {
    branchCode: `E2E-${run}`,
    parentName: parent,
    phone,
    consent: true,
    utm: { source: 'facebook', campaign: `he-${run}` },
  };
  const headers = { origin: `http://localhost:${process.env.E2E_WEB_PORT ?? '3000'}` };
  expect((await page.request.post('/api/v1/public/leads', { data: form, headers })).status()).toBe(
    202,
  );
  expect((await page.request.post('/api/v1/public/leads', { data: form, headers })).status()).toBe(
    202,
  );
  expect(
    (
      await page.request.post('/api/v1/public/leads', {
        data: { ...form, consent: false },
        headers,
      })
    ).status(),
  ).toBe(400);

  const staff = await (await browser.newContext()).newPage();
  await staff.goto('/login');
  await signIn(staff, email, temporary);
  await staff.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await staff.getByLabel('Mật khẩu mới', { exact: true }).fill(`staff-pass-${run}`);
  await staff.getByLabel('Nhập lại mật khẩu mới').fill(`staff-pass-${run}`);
  await staff.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(staff).toHaveURL('/staff');
  await staff.getByRole('navigation').getByRole('link', { name: 'Tuyển sinh' }).click();

  const card = staff.getByRole('link', { name: new RegExp(parent) });
  await expect(card).toHaveCount(1);
  await expect(staff.getByRole('heading', { name: /Lead mới \(1\)/ })).toBeVisible();
  await expectAccessible(staff);

  // A hand-made lead with the same phone is flagged before it is created.
  await staff.getByRole('button', { name: 'Thêm lead' }).click();
  await staff
    .getByRole('dialog')
    .getByLabel('Cơ sở', { exact: true })
    .selectOption({ label: `Cơ sở ${run}` });
  await staff.getByLabel('Họ tên phụ huynh').fill(`${parent} (hotline)`);
  await staff.getByLabel('Số điện thoại').fill(phone);
  await staff.getByRole('button', { name: 'Tạo lead' }).click();
  await expect(staff.getByRole('dialog').getByRole('alert')).toContainText('Đã có hồ sơ');
  await staff.getByRole('button', { name: 'Hủy' }).click();

  // A CSV file brings in more, and says what it skipped.
  await staff.getByRole('button', { name: 'Nhập CSV' }).click();
  await staff
    .getByRole('dialog')
    .getByLabel('Cơ sở', { exact: true })
    .selectOption({ label: `Cơ sở ${run}` });
  await staff.getByLabel('Tệp CSV').setInputFiles({
    name: `lead-${run}.csv`,
    mimeType: 'text/csv',
    buffer: Buffer.from(
      `parentName,phone,email,childName,childBirthDate,program,note\n${imported},${importedPhone},,Bé,2018-01-02,Robotics,\nTrùng,${phone},,,,,\n`,
    ),
  });
  await staff.getByRole('button', { name: 'Nhập lead' }).click();
  await expect(
    staff.getByRole('status').filter({ hasText: 'Đã tạo 1 lead, bỏ qua 1 lead trùng' }),
  ).toBeVisible();
  await staff.getByRole('button', { name: 'Đóng' }).click();
  await expect(staff.getByRole('link', { name: new RegExp(imported) })).toBeVisible();

  // Move the first lead on, then record a call on its timeline.
  const first = staff.locator('section', { has: card }).locator('div', { has: card }).last();
  await first.getByLabel('Chuyển bước').selectOption({ label: 'Đã liên hệ' });
  await expect(staff.getByRole('heading', { name: /Đã liên hệ \(1\)/ })).toBeVisible();
  await card.click();
  await expect(staff.getByRole('heading', { name: new RegExp(`${parent} · LD-`) })).toBeVisible();
  await expect(staff.getByText(/facebook \/ he-/)).toBeVisible();
  await expect(staff.getByText('Gửi lại biểu mẫu')).toBeVisible();
  await staff.getByLabel('Loại').selectOption('CALL');
  await staff.getByLabel('Nội dung').fill('Gọi lần 1, hẹn gọi lại');
  await staff.getByRole('button', { name: 'Ghi vào dòng thời gian' }).click();
  await expect(staff.getByText('Gọi lần 1, hẹn gọi lại')).toBeVisible();
  await expectAccessible(staff);

  // A task for myself shows on my list, and finishes there.
  await staff.getByRole('button', { name: 'Thêm việc' }).click();
  await staff.getByLabel('Việc cần làm', { exact: true }).fill(`Gọi lại ${run}`);
  await staff.getByLabel('Giao cho').selectOption({ label: staffName });
  await staff.getByLabel('Hạn (ngày)').fill('2030-01-01');
  await staff.getByRole('button', { name: 'Giao việc' }).click();
  await staff.getByRole('navigation').getByRole('link', { name: 'Việc của tôi' }).click();
  // The lead page also lists the task; check only once the task page has replaced it.
  await expect(staff.getByRole('heading', { name: 'Việc của tôi' })).toBeVisible();
  await expect(staff.getByText(`Gọi lại ${run}`)).toBeVisible();
  await staff.getByRole('button', { name: `Xong: Gọi lại ${run}` }).click();
  await expect(staff.getByText(`Gọi lại ${run}`)).toHaveCount(0);
  await expectAccessible(staff);
});
