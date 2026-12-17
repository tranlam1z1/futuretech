import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, createBranch, expectAccessible, signIn } from './support';

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? '3000'}`;
const DAY = 24 * 60 * 60_000;

test('a teacher sets a quiz, a student takes it, grades reach the family only when published', async ({
  page,
  browser,
}, info) => {
  test.slow();
  test.skip(info.project.name === 'mobile', 'the flow is the same; desktop covers the setup once');
  const run = randomUUID().slice(0, 8);
  const email = `e2e-asm-${run}@example.test`;
  const teacherName = `GV ${run}`;
  const childName = `Bé ${run}`;
  const quizTitle = `Kiểm tra ${run}`;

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

  const teacher = await (await browser.newContext()).newPage();
  await teacher.goto('/login');
  await signIn(teacher, email, temporary);
  await teacher.getByLabel('Mật khẩu hiện tại').fill(temporary);
  await teacher.getByLabel('Mật khẩu mới', { exact: true }).fill(`teacher-pass-${run}`);
  await teacher.getByLabel('Nhập lại mật khẩu mới').fill(`teacher-pass-${run}`);
  await teacher.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(teacher).toHaveURL('/teacher');

  // Setup that other specs already cover through screens goes through the API with the admin session.
  const api = (path: string) => `${ORIGIN}/api/v1${path}`;
  const send = async (method: 'post' | 'put', path: string, data: object = {}) => {
    const res = await page.request[method](api(path), { data, headers: { origin: ORIGIN } });
    expect(res.ok(), `${method} ${path}: ${await res.text()}`).toBe(true);
    return res.json();
  };
  const branches = await (await page.request.get(api(`/branches?search=${run}`))).json();
  const branch = (branches.items as { id: string; name: string }[]).find(
    (b) => b.name === `Cơ sở ${run}`,
  )!;
  const users = await (
    await page.request.get(api(`/users?search=${encodeURIComponent(email)}`))
  ).json();
  const teacherId = (users.items as { id: string }[])[0]!.id;
  const program = await send('post', '/programs', {
    code: `P-${run}`,
    name: `Robotics ${run}`,
    area: 'R',
  });
  const course = await send('post', '/courses', {
    programId: program.id,
    code: `C-${run}`,
    name: `Khóa ${run}`,
    level: 1,
    ageMin: 6,
    ageMax: 12,
  });
  await send('put', `/courses/${course.id}/teachers`, { userIds: [teacherId] });
  const room = await send('post', '/rooms', { branchId: branch.id, name: `Phòng ${run}` });
  const first = new Date(Date.now() + 500 * DAY + 7 * 3_600_000);
  const klass = await send('post', '/classes', {
    branchId: branch.id,
    courseId: course.id,
    code: `L-${run}`.toUpperCase(),
    name: `Lớp ${run}`,
    capacity: 10,
    teacherId,
    assistantIds: [],
    startDate: first.toISOString().slice(0, 10),
    sessions: 2,
    rules: [{ weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.id }],
  });
  const student = await send('post', '/students', {
    name: childName,
    birthDate: '2016-05-20',
    branchId: branch.id,
  });
  await send('post', `/classes/${klass.id}/enrollments`, { studentId: student.id });
  const { code } = await send('post', `/students/${student.id}/sign-in-code`);

  // The teacher writes questions and sets the quiz.
  await teacher.goto(`/staff/curriculum/courses/${course.id}/questions`);
  await teacher.getByRole('button', { name: 'Thêm câu hỏi' }).click();
  await teacher.getByLabel('Câu hỏi', { exact: true }).fill('Hai cộng hai bằng mấy?');
  await teacher.getByLabel('Các lựa chọn').fill('Ba\nBốn');
  await teacher.getByLabel('Đáp án đúng là lựa chọn số').fill('2');
  await teacher.getByRole('button', { name: 'Lưu' }).click();
  await expect(teacher.getByText('Hai cộng hai bằng mấy?')).toBeVisible({ timeout: 15_000 });
  await expectAccessible(teacher);

  await teacher.goto(`/staff/classes/${klass.id}/assessment`);
  await teacher.getByRole('button', { name: 'Tạo bài' }).click();
  await teacher.getByLabel('Tiêu đề', { exact: true }).fill(quizTitle);
  await teacher.getByLabel('Hai cộng hai bằng mấy?').check();
  await teacher.getByRole('button', { name: 'Lưu' }).click();
  await teacher.getByRole('link', { name: quizTitle }).click();
  await teacher.getByRole('button', { name: 'Đăng cho học viên' }).click();
  await expect(teacher.getByText('Đang mở')).toBeVisible();
  await expectAccessible(teacher);

  // The student takes it.
  const child = await (await browser.newContext()).newPage();
  await child.goto(`/student/enter#${code}`);
  await child.getByRole('button', { name: 'Vào lớp' }).click();
  await expect(child).toHaveURL('/student');
  await child.getByRole('navigation').getByRole('link', { name: 'Bài tập' }).click();
  await child.getByRole('link', { name: new RegExp(quizTitle) }).click();
  await child.getByRole('button', { name: 'Bắt đầu làm bài' }).click();
  await child.getByLabel('Bốn').check();
  await expectAccessible(child);
  await child.getByRole('button', { name: 'Nộp bài' }).click();
  await expect(child.getByText('Đang chờ cô thầy chấm và công bố điểm')).toBeVisible();

  // Marked, but private until the teacher publishes.
  await child.goto('/student');
  await expect(child.getByText('Chưa có điểm được công bố')).toBeVisible();
  await teacher.reload();
  await expect(teacher.getByText('1/1 · chưa công bố')).toBeVisible();
  await teacher.getByRole('button', { name: 'Công bố điểm (1)' }).click();
  await expect(teacher.getByRole('button', { name: 'Công bố điểm (0)' })).toBeDisabled();
  await child.reload();
  await expect(child.getByText(`${quizTitle} · Lớp ${run} · 1/1`)).toBeVisible();
  await expectAccessible(child);

  // Publishing told the child, and a class announcement reaches the same inbox.
  await teacher.goto(`/staff/classes/${klass.id}/assessment`);
  await teacher.getByLabel('Tiêu đề thông báo').fill(`Nghỉ lễ ${run}`);
  await teacher.getByLabel('Nội dung thông báo').fill('Tuần sau cả lớp nghỉ');
  await teacher.getByRole('button', { name: 'Gửi thông báo' }).click();
  await expect(teacher.getByRole('status').filter({ hasText: 'Đã gửi cho' })).toBeVisible({
    timeout: 15_000,
  });
  await child.goto('/student/notifications');
  await expect(child.getByText('Có điểm mới')).toBeVisible();
  await expect(child.getByText(`Nghỉ lễ ${run}`).first()).toBeVisible();
  await expectAccessible(child);

  // Tuition: the administrator prices the course, writes a contract in two instalments and takes the first payment.
  await page.goto('/staff/pricing');
  await page.getByRole('button', { name: 'Thêm gói' }).click();
  await page.getByLabel('Khóa học').selectOption({ label: `Khóa ${run}` });
  await page.getByLabel('Áp dụng cho').selectOption({ label: `Cơ sở ${run}` });
  await page.getByLabel('Tên gói').fill(`Trọn khóa ${run}`);
  await page.getByLabel('Số tiền (đồng)').fill('1200000');
  await page.getByLabel('Hiệu lực từ').fill('2020-01-01');
  await page.getByRole('button', { name: 'Lưu gói' }).click();
  await expect(page.getByText(`Trọn khóa ${run}`)).toBeVisible();
  await expectAccessible(page);

  await page.goto('/staff/contracts');
  await page.getByRole('button', { name: 'Lập hợp đồng' }).click();
  await page.getByLabel('Lớp', { exact: true }).selectOption({ label: `Lớp ${run}` });
  await expect(page.getByRole('option', { name: new RegExp(childName) })).toBeAttached();
  await page.getByLabel('Học viên').selectOption({ index: 1 });
  await page.getByLabel('Gói học phí').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Tạo hợp đồng nháp' }).click();
  await expect(page.getByText('1.200.000 ₫').first()).toBeVisible();
  await page.getByLabel('Số đợt').fill('2');
  await page.getByLabel('Người ký (phụ huynh)').fill('Phụ huynh A');
  await page.getByRole('button', { name: 'Xác nhận hợp đồng' }).click();
  await expect(page.getByText('Đã xác nhận').first()).toBeVisible();

  await page.goto('/staff/receivables');
  await expect(page.locator('td', { hasText: 'Chưa đến hạn' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Ghi thu' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ghi thu' }).click();
  await expect(page.locator('td', { hasText: 'Đã thu đủ' })).toBeVisible();
  await expectAccessible(page);
});
