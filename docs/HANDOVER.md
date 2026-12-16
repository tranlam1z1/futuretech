# Handover

Phiên 2026-12-16.

## Vừa hoàn thành

F10 code xong (REVIEW). D-044 đã xác nhận. Chi tiết: `PROJECT_STATUS.md`.

## Git

`feat/F00-bootstrap` → `F01-identity` → `F02-people` → `F05-curriculum` → `F06-academic` → `F08-teaching` → `F03-crm` → `F04-website` (đã push) → `F09-assessment` (đã push) → `F10-parent-notifications` (chưa commit), chưa merge.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run db:migrate:deploy` (migration có `CREATE EXTENSION btree_gist`, cần quyền tạo extension), `npm run build`.

## Quyết định mới

D-045. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026.

## Lưu ý

- Quyền học vụ nằm ở `backend-core/src/academic/application/access.ts`; sửa phải chạy academic.int-spec.
- Lock lớp theo thứ tự id (`lockClasses`) để tránh deadlock.
- Test dùng ngày tương đối so với hôm nay (giờ Việt Nam); đừng đóng cứng ngày.
- Quyền giảng dạy: `teaching/application/lessons.ts`; cửa sổ ở `teaching/domain/windows.ts`; allowlist ở `hosts.ts`. Ghim phiên bản: `academic/application/pin.ts` (bắt đầu, hoàn thành, lưu tiến độ).
- CRM: `backend-core/src/crm`; khóa liên hệ qua `lockContacts` (đã sắp xếp), phân lead qua `nextAssignee`. Form công khai `POST /public/leads`, giới hạn 30 lần/giờ/IP. DB dev có thể đầy cơ sở do E2E; chạy E2E trên DB mới (`CREATE DATABASE`, `db:migrate:deploy`, `db:seed`, đặt `DATABASE_URL`).
- Website: `backend-core/src/cms`, trang công khai `apps/web/src/app/(site)`; API công khai `/public/*`; bản đăng là snapshot `published` của `site_pages`. Trang công khai luôn `force-dynamic`, không dùng `loading.tsx` gốc (làm trang không tồn tại trả 200). Cấu hình site là một bản ghi chung: E2E sửa nó chỉ ở project desktop.
- Prisma bỏ điều kiện quan hệ rỗng trong `OR`.

- Chấm điểm: `backend-core/src/assessment`; đăng bài sao chép câu hỏi vào `assignments.questions` (khóa đáp án không bao giờ gửi học viên: xem `student.ts` `shown`). Điểm cao nhất của các lần làm được tính; chỉ bài ĐÃ ĐÓNG tính vào chứng chỉ, bài không làm tính 0. Khóa dòng ghi danh (`lockEnrollment`) để đếm lượt làm.
- Học viên test: tạo `User` với grant STUDENT rồi gán `Student.userId`. E2E assessment dựng dữ liệu qua API bằng phiên admin; giáo viên phải đổi mật khẩu trước khi được gán khóa.
- E2E full chạy song song có thể quá 5 giây ở vài bước (academic, assessment) khi máy tải nặng; chạy lại riêng thì xanh.

- Thông báo: `backend-core/src/notifications`; `notifyStudents` ghi trong giao dịch của sự kiện, `dedupeKey` + unique (userId, dedupeKey) chặn trùng. Người nhận = tài khoản học viên + phụ huynh liên kết đã xác minh, chưa thu hồi. Chưa có kênh ngoài.
- E2E: danh sách cơ sở API chỉ trả 100 đầu, dùng `?search=<run>` khi tìm cơ sở trong test.

## Task tiếp theo

F10 đã commit và push. Chờ người dùng demo F10 và duyệt phase kế.
