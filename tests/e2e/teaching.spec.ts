import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

const pad = (n: number) => String(n).padStart(2, '0');

test('staff attach a lesson; the teacher teaches it; a link opens only once its domain is approved', async ({
  page,
  browser,
}) => {
  test.slow(); // two people, two browser sessions
  // A session ten minutes from now, in Vietnamese time, so it is open to teach and not yet over.
  const local = new Date(Date.now() + 7 * 60 * 60_000 + 10 * 60_000);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  test.skip(minutes + 30 >= 24 * 60, 'the session would run past midnight');
  const start = `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
  const end = `${pad(Math.floor((minutes + 30) / 60))}:${pad((minutes + 30) % 60)}`;

  const run = randomUUID().slice(0, 8);
  const email = `e2e-teacher-${run}@example.test`;
  const teacherName = `GV ${run}`;
  const courseName = `Khóa ${run}`;
  const lessonName = `Bài ${run}`;
  const roomName = `Phòng ${run}`;
  // The allowlist is shared by every run, so each run needs a domain nobody approved before.
  const host = `e2e-${run}.example.org`;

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
  await teacher.getByRole('button', { name: 'Thêm liên kết' }).click();
  await teacher.getByLabel('Tên mục 1').fill('Scratch');
  await teacher.getByLabel('Địa chỉ mục 1').fill(`https://${host}/`);
  await teacher.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(teacher.getByText('Đã lưu')).toBeVisible();
  await teacher.getByRole('button', { name: 'Gửi duyệt' }).click();
  await expect(teacher.getByRole('button', { name: /Chờ duyệt/ })).toBeVisible();
  const lessonUrl = teacher.url();

  await page.goto(lessonUrl);
  await page.getByRole('button', { name: 'Công bố', exact: true }).click();
  await page.getByRole('button', { name: 'Xác nhận công bố' }).click();
  await expect(page.getByRole('button', { name: /Đang công bố/ })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Lớp học' }).click();
  await page.getByRole('button', { name: 'Thêm phòng' }).click();
  await page.getByLabel('Cơ sở').selectOption({ label: `Cơ sở ${run}` });
  await page.getByLabel('Tên phòng').fill(roomName);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText(roomName)).toBeVisible();
  await page.getByRole('button', { name: 'Thêm lớp học' }).click();
  await page.getByLabel('Cơ sở').selectOption({ label: `Cơ sở ${run}` });
  await page.getByLabel('Khóa học').selectOption({ label: `Robotics ${run} · ${courseName}` });
  await page.getByLabel('Mã lớp').fill(`L-${run}`);
  await page.getByLabel('Tên lớp').fill(`Lớp L-${run}`);
  await page.getByLabel('Giáo viên', { exact: true }).selectOption({ label: teacherName });
  await page.getByLabel('Số buổi').fill('2');
  await page.getByLabel('Thứ (khung 1)').selectOption(String(local.getUTCDay() || 7));
  await page.getByLabel('Từ (khung 1)').fill(start);
  await page.getByLabel('Đến (khung 1)').fill(end);
  await page.getByLabel('Phòng (khung 1)').selectOption({ label: roomName });
  await page.getByRole('button', { name: 'Tạo lớp' }).click();
  await expect(page.getByRole('heading', { name: `Lớp L-${run}` })).toBeVisible();

  await page.getByRole('button', { name: 'Gắn bài theo thứ tự' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã gắn' })).toBeVisible();
  await expect(page.getByText(`Bài: ${lessonName}`).first()).toBeVisible();
  await expectAccessible(page);

  await teacher.goto('/teacher');
  await teacher
    .getByRole('link', { name: new RegExp(`Lớp L-${run}`) })
    .first()
    .click();
  await expect(teacher.getByText('Bản 1, công bố hiện tại')).toBeVisible();
  await teacher.getByRole('link', { name: 'Vào chế độ trình chiếu' }).click();
  await expect(teacher.getByText('Slide 1 / 2')).toBeVisible();
  await expect(teacher.getByText('Mục tiêu của buổi học')).toBeVisible();
  await teacher.getByRole('button', { name: 'Đánh dấu đã dạy' }).click();
  await expect(teacher.getByRole('button', { name: 'Bỏ đánh dấu đã dạy' })).toBeVisible();
  await teacher.getByRole('button', { name: 'Slide sau' }).click();
  await expect(
    teacher.getByText(new RegExp(`${host.replaceAll('.', '\\.')} chưa được duyệt`)),
  ).toBeVisible();
  await expect(teacher.getByRole('link', { name: /Scratch/ })).toHaveCount(0);
  await expectAccessible(teacher);

  await page.getByRole('navigation').getByRole('link', { name: 'Cài đặt' }).click();
  await page.getByRole('button', { name: 'Liên kết ngoài' }).click();
  await page.getByRole('button', { name: 'Thêm tên miền' }).click();
  await page.getByLabel('Tên miền', { exact: true }).fill(host);
  await page.getByLabel('Tên phần mềm', { exact: true }).fill('Scratch');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText(host, { exact: true })).toBeVisible();

  await teacher.reload();
  await expect(teacher.getByRole('button', { name: 'Bỏ đánh dấu đã dạy' })).toBeVisible();
  await teacher.getByRole('button', { name: 'Slide sau' }).click();
  const open = teacher.getByRole('link', { name: /Scratch/ });
  await expect(open).toHaveAttribute('href', `https://${host}/`);
  await expect(open).toHaveAttribute('rel', 'noopener noreferrer');
  await expectAccessible(teacher);
});
