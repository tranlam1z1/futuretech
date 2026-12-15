import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

test('a teacher writes a lesson with a file; an administrator publishes it', async ({
  page,
  browser,
}) => {
  test.slow(); // two people, two browser sessions
  const run = randomUUID().slice(0, 8);
  const email = `e2e-teacher-${run}@example.test`;
  const teacherName = `GV ${run}`;
  const courseName = `Khóa ${run}`;
  const lessonName = `Bài ${run}`;

  await becomeAdmin(page, run);
  await createBranch(page, run);
  await page.getByRole('button', { name: 'Tài khoản', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm tài khoản' }).click();
  await page.getByLabel('Họ tên', { exact: true }).fill(teacherName);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Vai trò', { exact: true }).selectOption('TEACHER');
  await page.getByLabel('Cơ sở', { exact: true }).selectOption({ label: `Cơ sở ${run}` });
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const temporary = await page.getByTestId('temporary-password').innerText();
  await page.getByRole('button', { name: 'Đã ghi lại' }).click();

  await page.getByRole('navigation').getByRole('link', { name: 'Chương trình' }).click();
  await page.getByRole('button', { name: 'Thêm chương trình' }).click();
  await page.getByLabel('Mã', { exact: true }).fill(`P-${run}`);
  await page.getByLabel('Tên', { exact: true }).fill(`Robotics ${run}`);
  await page.getByLabel('Mảng').fill('Robotics');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await page.getByRole('button', { name: `Thêm khóa vào Robotics ${run}` }).click();
  await page.getByLabel('Mã', { exact: true }).fill(`C-${run}`);
  await page.getByLabel('Tên khóa').fill(courseName);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await page.getByRole('link', { name: courseName }).click();
  await page.getByRole('button', { name: 'Gán giáo viên' }).click();
  await page.getByLabel(teacherName).check();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await page.getByRole('button', { name: 'Thêm chương' }).click();
  await page.getByLabel('Tên chương').fill('Làm quen');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('heading', { name: 'Làm quen' })).toBeVisible();
  await expectAccessible(page);
  const courseUrl = page.url();

  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto('/login');
  await signIn(teacher, email, temporary);
  await teacher.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await teacher.getByLabel('Mật khẩu mới', { exact: true }).fill(`teacher-pass-${run}`);
  await teacher.getByLabel('Nhập lại mật khẩu mới').fill(`teacher-pass-${run}`);
  await teacher.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(teacher).toHaveURL('/teacher');
  await teacher.goto(courseUrl);
  await teacher.getByRole('button', { name: 'Thêm bài vào Làm quen' }).click();
  await teacher.getByLabel('Tên bài').fill(lessonName);
  await teacher.getByRole('button', { name: 'Lưu' }).click();
  await teacher.getByRole('link', { name: lessonName }).click();
  await teacher.getByRole('button', { name: 'Soạn bản mới' }).click();
  await teacher.getByRole('textbox', { name: 'Nội dung bài học' }).fill('Mục tiêu của buổi học');
  await teacher.getByLabel('Tải tệp lên').setInputFiles({
    name: `giao-an-${run}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nsynthetic\n'),
  });
  await expect(teacher.getByLabel('Tên mục 1')).toHaveValue(`giao-an-${run}.pdf`);
  await teacher.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(teacher.getByText('Đã lưu')).toBeVisible();
  await expectAccessible(teacher);
  await teacher.getByRole('button', { name: 'Gửi duyệt' }).click();
  await expect(teacher.getByRole('button', { name: /Chờ duyệt/ })).toBeVisible();
  const lessonUrl = teacher.url();

  await page.goto(lessonUrl);
  await page.getByRole('button', { name: 'Công bố', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận công bố' }).click();
  await expect(page.getByRole('button', { name: /Đang công bố/ })).toBeVisible();

  await teacher.reload();
  await expect(teacher.getByText('Mục tiêu của buổi học')).toBeVisible();
  await expectAccessible(teacher);
  const download = teacher.waitForResponse((r) => r.url().includes('/download'));
  await teacher.getByRole('button', { name: `Mở giao-an-${run}.pdf` }).click();
  const { url } = (await (await download).json()) as { url: string };
  const file = await teacher.request.get(url);
  expect(file.status()).toBe(200);
  expect((await file.body()).toString()).toContain('synthetic');
});
