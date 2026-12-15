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

## F06 (nhánh `feat/F06-academic`)

| PRD ID | Đã có                                         | API / Screen                            | Test                                   | Còn thiếu                                                   | Trạng thái  |
| ------ | --------------------------------------------- | --------------------------------------- | -------------------------------------- | ----------------------------------------------------------- | ----------- |
| LMS-16 | Ghi danh theo lớp, sĩ số, cảnh báo            | `/classes/:id/enrollments`              | academic.int-spec                      | Ghi danh theo mã, tự do, trả phí (F07/P3)                   | IN_PROGRESS |
| LMS-18 | Lịch tuần, lịch trong cổng phụ huynh/học viên | `/sessions`, `/me/*/schedule`           | academic.int-spec, academic.test       | Đồng bộ Google Calendar, nhắc qua Zalo/email (INT-04/10/13) | IN_PROGRESS |
| LMS-20 | Điểm danh một bản ghi chung                   | `/sessions/:id/attendance`              | academic.int-spec, academic.spec (e2e) | Đồng bộ báo cáo (F12); UAT                                  | REVIEW      |
| CRM-29 | Lớp, lịch, phòng, giáo viên, chống trùng      | `/classes`, `/rooms`, `/staff/calendar` | constraints.spec, academic.int-spec    | UAT                                                         | REVIEW      |
| CRM-30 | Điểm danh, học bù                             | `/sessions/:id/makeup`                  | academic.int-spec                      | Tự tính số buổi (Q04); UAT                                  | REVIEW      |
| CRM-31 | Chuyển lớp, bảo lưu, nghỉ học, lịch sử        | `/enrollments/:id/*`                    | academic.int-spec                      | Chính sách hoàn phí (Q04, F07); UAT                         | REVIEW      |

## F08 (nhánh `feat/F08-teaching`)

| PRD ID | Đã có                                                     | API / Screen                                        | Test                                | Còn thiếu                                       | Trạng thái  |
| ------ | --------------------------------------------------------- | --------------------------------------------------- | ----------------------------------- | ----------------------------------------------- | ----------- |
| LMS-01 | Giáo viên mở bài của buổi mình trong cửa sổ cho phép      | `/sessions/:id/lesson`, `/teacher/sessions/:id`     | teaching.int-spec, teaching.spec    | UAT                                             | REVIEW      |
| LMS-02 | Gắn bài theo buổi, theo thứ tự khóa; bản đã dạy được ghim | `/sessions/:id/lesson`, `/classes/:id/lessons/auto` | teaching.int-spec, constraints.spec | UAT                                             | REVIEW      |
| LMS-21 | Link ngoài qua allowlist; trình chiếu; tiến độ và ghi chú | `/allowed-hosts`, `/teacher/sessions/:id/teach`     | teaching.int-spec, teaching.spec    | SSO website (INT-08), nhật ký truy cập học viên | BLOCKED     |
| LMS-41 | Bảng điều khiển giáo viên                                 | `/teacher/dashboard`, `/teacher`                    | teaching.int-spec, teaching.test    | Phần học viên mở học liệu; UAT                  | IN_PROGRESS |

## F03 (nhánh `feat/F03-crm`)

| PRD ID | Đã có                                                     | API / Screen                               | Test                             | Còn thiếu                                                | Trạng thái  |
| ------ | --------------------------------------------------------- | ------------------------------------------ | -------------------------------- | -------------------------------------------------------- | ----------- |
| CRM-04 | Form web công khai, nhập tay, nhập CSV                    | `/public/leads`, `/leads`, `/leads/import` | crm.int-spec, crm.spec           | Facebook/Zalo/TikTok/hotline tự động (Q08, INT-03/04/05) | IN_PROGRESS |
| CRM-05 | Round-robin trong cơ sở, giao lại                         | `/leads/:id/assignee`                      | crm.int-spec                     | Luật theo chương trình/nguồn, cảnh báo lead chưa xử lý   | IN_PROGRESS |
| CRM-06 | Phát hiện trùng SĐT/email, gộp tay, giữ lịch sử           | `/leads`, `/leads/:id/merge`               | crm.int-spec                     | UAT                                                      | REVIEW      |
| CRM-08 | Nguồn, UTM theo lead                                      | `/leads`                                   | crm.int-spec                     | Chi phí mỗi lead, báo cáo theo chiến dịch (F12)          | IN_PROGRESS |
| CRM-09 | Pipeline dạng cột, chuyển bước hợp lệ                     | `/staff/leads`, `/leads/:id/stage`         | crm.int-spec, crm.test, crm.spec | Kéo thả, tùy chỉnh bước                                  | IN_PROGRESS |
| CRM-10 | Bắt buộc lý do khi mất lead                               | `/leads/:id/stage`                         | crm.int-spec, crm.test           | Báo cáo lý do (F12)                                      | REVIEW      |
| CRM-11 | Đặt lịch, ghi kết quả học thử                             | `/leads/:id/trials`, `/staff/trials`       | crm.int-spec, crm.test           | Nhắc lịch tự động (F10), test đầu vào (GAP-01)           | IN_PROGRESS |
| CRM-13 | Dòng thời gian cuộc gọi, tin nhắn, ghi chú, bước, học thử | `/leads/:id`                               | crm.int-spec, crm.spec           | Lịch học chính thức, thanh toán, khiếu nại (F06/F07)     | IN_PROGRESS |
| CRM-14 | Thẻ phân nhóm                                             | `/leads/:id/tags`                          | crm.int-spec                     | Phân khúc tự động                                        | IN_PROGRESS |
| CRM-21 | Việc có hạn giao cho nhân viên                            | `/tasks`, `/staff/tasks`                   | crm.int-spec, crm.test, crm.spec | Thông báo email/trong app (F10)                          | IN_PROGRESS |
