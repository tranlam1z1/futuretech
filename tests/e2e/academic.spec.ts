import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

/** The ISO weekday of today in Vietnam. */
const weekday = () => {
  const local = new Date(Date.now() + 7 * 60 * 60_000);
  return String(local.getUTCDay() || 7);
};

test('academic staff schedule a class; the teacher takes attendance', async ({ page, browser }) => {
  test.slow(); // two people, two browser sessions
  const run = randomUUID().slice(0, 8);
  const email = `e2e-teacher-${run}@example.test`;
  const teacherName = `GV ${run}`;
  const studentName = `Bé ${run}`;
  const roomName = `Phòng ${run}`;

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
  await page.getByLabel('Tên khóa').fill(`Khóa ${run}`);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('link', { name: `Khóa ${run}` })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Lớp học' }).click();
  await page.getByRole('button', { name: 'Thêm phòng' }).click();
  await page.getByLabel('Cơ sở').selectOption({ label: `Cơ sở ${run}` });
  await page.getByLabel('Tên phòng').fill(roomName);
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText(roomName)).toBeVisible();

  // A session today from 00:00 has always started, so the teacher may take attendance now.
  const addClass = async (code: string) => {
    await page.getByRole('button', { name: 'Thêm lớp học' }).click();
    await page.getByLabel('Cơ sở').selectOption({ label: `Cơ sở ${run}` });
    await page.getByLabel('Khóa học').selectOption({ label: `Robotics ${run} · Khóa ${run}` });
    await page.getByLabel('Mã lớp').fill(code);
    await page.getByLabel('Tên lớp').fill(`Lớp ${code}`);
    await page.getByLabel('Giáo viên', { exact: true }).selectOption({ label: teacherName });
    await page.getByLabel('Số buổi').fill('3');
    await page.getByLabel('Thứ (khung 1)').selectOption(weekday());
    await page.getByLabel('Từ (khung 1)').fill('00:00');
    await page.getByLabel('Đến (khung 1)').fill('00:30');
    await page.getByLabel('Phòng (khung 1)').selectOption({ label: roomName });
    await page.getByRole('button', { name: 'Tạo lớp' }).click();
  };
  await addClass(`L-${run}`);
  await expect(page.getByRole('heading', { name: `Lớp L-${run}` })).toBeVisible();
  await expectAccessible(page);
  const classUrl = page.url();

  // The same room at the same time is refused, and says why.
  await page.goto('/staff/classes');
  await addClass(`M-${run}`);
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('phòng đã có lớp khác');
  await page.getByRole('button', { name: 'Hủy' }).click();

  await page.getByRole('navigation').getByRole('link', { name: 'Học viên' }).click();
  await page.getByRole('button', { name: 'Thêm học viên' }).click();
  await page.getByLabel('Họ tên', { exact: true }).fill(studentName);
  await page.getByLabel('Ngày sinh').fill('2019-01-01');
  await page.getByLabel('Cơ sở chính').selectOption({ label: `Cơ sở ${run}` });
  await page.getByRole('button', { name: 'Tạo hồ sơ' }).click();
  await expect(page.getByRole('heading', { name: studentName })).toBeVisible();

  await page.goto(classUrl);
  await page.getByRole('button', { name: 'Ghi danh học viên' }).click();
  await page.getByLabel('Tìm học viên').fill(studentName);
  await page.getByRole('button', { name: `Chọn ${studentName}` }).click();
  await page.getByRole('button', { name: 'Ghi danh', exact: true }).click();
  await expect(page.getByText(studentName)).toBeVisible();

  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto('/login');
  await signIn(teacher, email, temporary);
  await teacher.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await teacher.getByLabel('Mật khẩu mới', { exact: true }).fill(`teacher-pass-${run}`);
  await teacher.getByLabel('Nhập lại mật khẩu mới').fill(`teacher-pass-${run}`);
  await teacher.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(teacher).toHaveURL('/teacher');
  await teacher
    .getByRole('link', { name: new RegExp(`Lớp L-${run}`) })
    .first()
    .click();
  const group = teacher.getByRole('group', { name: `Điểm danh ${studentName}` });
  await group.getByRole('button', { name: 'Có mặt' }).click();
  await teacher.getByRole('button', { name: 'Lưu điểm danh' }).click();
  await expect(group.getByRole('button', { name: 'Có mặt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expectAccessible(teacher);

  // The teacher cannot reach the management screens.
  await teacher.goto('/staff/classes');
  await expect(teacher.getByRole('button', { name: 'Thêm lớp học' })).toHaveCount(0);
  await page.goto('/staff/calendar');
  await expect(page.getByRole('heading', { name: 'Lịch học' })).toBeVisible();
  await expectAccessible(page);
});
