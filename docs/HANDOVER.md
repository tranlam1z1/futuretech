# Handover

Phiên 2026-12-16.

## Vừa hoàn thành

F07 (REVIEW): phân trang `/contracts` và `/receivables`, lọc trạng thái và cộng tiền bằng SQL (`billing/application/access.ts`: `balances`, `owedColumns`), phiên database ép UTC, khóa ghi danh khi xác nhận hợp đồng. Security review độc lập đã chạy. Chi tiết và kết quả lệnh: `PROJECT_STATUS.md`.

File đổi: `backend-core/src/billing/application/*`, `contracts/src/index.ts`, `database/src/index.ts` (export thêm giá trị `Prisma`, `timezone=UTC`), `billing.controller.ts`, `web/src/features/billing/*`, `billing.int-spec.ts`.

Lệnh đã chạy: lint, typecheck, format:check, build, test, test:integration, test:e2e, gitleaks qua Docker. Đã tạo thêm DB local `futuretech_f07p`, `futuretech_f07p_test`, `futuretech_e2e_f07p`, `futuretech_e2e_f07p2`.

## Git

`feat/F00-bootstrap` → `F01-identity` → `F02-people` → `F05-curriculum` → `F06-academic` → `F08-teaching` → `F03-crm` → `F04-website` (đã push) → `F09-assessment` (đã push) → `F10-parent-notifications` (đã push) → `F11-migration` (đã push) → `F12-reporting` (đã push) → `F07-billing` (commit `92864a8` đã push; phân trang `743db90` đã push). Đã merge (fast-forward) vào `main` tại `1149488`, CI xanh ở commit đó.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run db:migrate:deploy` (migration có `CREATE EXTENSION btree_gist`, cần quyền tạo extension), `npm run build`.

## Quyết định mới

Không có. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-049.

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
- Nhập/xuất: `backend-core/src/integrations`; CSV tự viết (`domain/csv.ts`, không thêm thư viện), cột mẫu ở `domain/student-rows.ts`. Quyền `integrations:manage` (ADMIN). `(source, kind, externalId)` unique; khóa `pg_advisory_xact_lock` theo nguồn. Báo cáo tiến độ: `backend-core/src/reporting`.
- Integration test dùng DB `<tên>_test` không bao giờ dọn; sau nhiều lần chạy `cms.int-spec` (2 test danh sách công khai bị cắt ở 100) có thể đỏ. Chạy với `DATABASE_URL` trỏ DB mới (đã làm với `futuretech_f11`, `futuretech_e2e_f11`).
- Báo cáo: `backend-core/src/reporting/application/business-reports.ts`; kỳ theo ngày giờ Việt Nam; tỷ lệ trả `null` khi mẫu số 0 (UI hiện N/A); `revenue`, `costPerLead`, `cac` luôn `null` tới khi có F07 và chi phí chiến dịch.
- Học phí: `backend-core/src/billing`; tiền là số nguyên VND; `payments` chỉ ghi thêm (trigger) nên sửa sai bằng phiếu hoàn; khóa dòng `receivables` khi ghi tiền. Công nợ không được gắn vào quyền học. ACCOUNTANT bắt buộc MFA.
- E2E: danh sách cơ sở API chỉ trả 100 đầu, dùng `?search=<run>` khi tìm cơ sở trong test.

## Task tiếp theo

Chờ người dùng demo F07. Mọi phase P1 trong plan đã có code (REVIEW); còn lại là UAT và trả lời Q01–Q13.
