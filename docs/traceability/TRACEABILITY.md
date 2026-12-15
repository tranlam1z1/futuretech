# Requirement Traceability

Chuỗi: PRD ID -> module -> API -> screen -> test -> commit. F01 trên nhánh `feat/F01-identity`.
Chưa PRD ID nào DONE: chưa có UAT, và một phần phạm vi thuộc phase sau hoặc bị chặn.

| PRD ID          | Đã có                                                   | API / Screen                  | Test                                       | Còn thiếu                                    | Trạng thái  |
| --------------- | ------------------------------------------------------- | ----------------------------- | ------------------------------------------ | -------------------------------------------- | ----------- |
| LMS-06          | Đăng nhập email/SĐT + mật khẩu                          | `/auth/*`, `/login`           | auth.int-spec, identity.spec               | Đăng ký, Google, OTP, SSO website            | BLOCKED     |
| LMS-09          | Vai trò, quyền F01                                      | `/users/:id/roles`            | access.spec, admin.int-spec                | Quyền theo đối tượng học viên/lớp (F02, F06) | IN_PROGRESS |
| LMS-47          | —                                                       | —                             | —                                          | Chính sách Q07: đồng ý, kiểm duyệt           | BLOCKED     |
| LMS-50, CRM-47  | Phân quyền, mã hóa TOTP, backup thủ công + thử phục hồi | `infra/scripts`               | constraints.spec, restore-check            | Backup tự động/mã hóa, TLS, rà soát pháp lý  | IN_PROGRESS |
| WEB-30          | Vai trò Admin/Biên tập/Marketing, nhật ký               | `/staff/settings`             | admin.int-spec                             | Quyền CMS (F04)                              | IN_PROGRESS |
| WEB-33          | CSRF, rate limit, header bảo mật                        | toàn API                      | auth/hardening.int-spec                    | SSL, backup tự động                          | IN_PROGRESS |
| CRM-01          | Thêm cơ sở không cần lập trình, phạm vi theo cơ sở      | `/branches`                   | admin.int-spec, identity.spec              | Tách dữ liệu lớp/nhân sự/báo cáo             | IN_PROGRESS |
| CRM-43          | Phân quyền vai trò + cơ sở                              | guard, `/users`, `/branches`  | admin.int-spec                             | UAT                                          | REVIEW      |
| CRM-44          | Ai làm gì, khi nào; chỉ ghi thêm                        | `/audit-events`               | constraints.spec, admin/hardening.int-spec | UAT; sự kiện của module sau                  | REVIEW      |
| NFR-04 (hỗ trợ) | IDOR cross-branch, CSRF, rate limit                     | —                             | admin/hardening.int-spec                   | Upload (F05)                                 | IN_PROGRESS |
| WEB-25 (hỗ trợ) | Responsive, axe                                         | app shell, `/login`, settings | smoke.spec, identity.spec                  | Nghiệm thu ở F04                             | TODO        |

## F02 (nhánh `feat/F02-people`)

| PRD ID | Đã có                                                                     | API / Screen                      | Test                                      | Còn thiếu                              | Trạng thái  |
| ------ | ------------------------------------------------------------------------- | --------------------------------- | ----------------------------------------- | -------------------------------------- | ----------- |
| LMS-07 | Một phụ huynh nhiều con, chuyển hồ sơ nhanh, chỉ xem liên kết đã xác minh | `/me/children`, `/parent`         | people.int-spec, portal.test, people.spec | UAT                                    | REVIEW      |
| LMS-08 | QR/mã dùng một lần, không cần email                                       | `/auth/student`, `/student/enter` | people.int-spec, people.spec              | Giáo viên tự cấp và mã lớp (F06); UAT  | IN_PROGRESS |
| CRM-12 | Hồ sơ phụ huynh – học viên, trường, lớp, sở thích, năng lực               | `/students`, `/staff/students`    | people.int-spec, people.spec              | Chính sách Q07 trước dữ liệu thật; UAT | REVIEW      |

## F05 (nhánh `feat/F05-curriculum`)

| PRD ID | Đã có                                                | API / Screen              | Test                                   | Còn thiếu                         | Trạng thái  |
| ------ | ---------------------------------------------------- | ------------------------- | -------------------------------------- | --------------------------------- | ----------- |
| LMS-03 | Một kho dùng chung mọi cơ sở, quyền sửa theo vai trò | `/programs`, `/lessons`   | curriculum.int-spec                    | UAT                               | REVIEW      |
| LMS-11 | Chương trình → Khóa → Chương → Bài                   | `/staff/curriculum`       | curriculum.int-spec, curriculum.spec   | UAT                               | REVIEW      |
| LMS-12 | Cấp độ, độ tuổi, khóa tiên quyết                     | `/courses`                | curriculum.int-spec                    | Gợi ý lộ trình cho học viên (F06) | IN_PROGRESS |
| LMS-13 | Bài đọc, PDF, ảnh, PowerPoint, MP4, link, YouTube    | `/versions`, `/resources` | resources.int-spec, content/files.spec | SCORM/H5P                         | BLOCKED     |
| LMS-14 | Kho bài, phiên bản, thẻ                              | `/lessons?tag=`           | curriculum.int-spec                    | UAT                               | REVIEW      |
