# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F03 — CRM tuyển sinh: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F03-crm`.
PRD ID hoàn thành: 0/143.

## Phase trước

| Phase                         | Trạng thái                | Nhánh                 |
| ----------------------------- | ------------------------- | --------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap`  |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`   |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                    | `feat/F02-people`     |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận | `feat/F05-curriculum` |
| F06 Học vụ, lịch, điểm danh   | REVIEW; D-035 đã xác nhận | `feat/F06-academic`   |
| F08 Giảng dạy tại lớp         | REVIEW; D-039 đã xác nhận | `feat/F08-teaching`   |

Chưa nhánh nào merge vào `main`.

## Task F03

| Task             | PRD ID                            | Trạng thái | Bằng chứng                         | Còn lại                                     |
| ---------------- | --------------------------------- | ---------- | ---------------------------------- | ------------------------------------------- |
| F03-01 BA        | CRM-04/05/06/08/09/10/11/13/14/21 | REVIEW     | plan F03; 4 quyết định xác nhận    | D-041 chờ xác nhận; Q08 (kênh ngoài) còn mở |
| F03-02 DB/domain | như trên                          | REVIEW     | domain unit 23; constraint 18/18   | —                                           |
| F03-03 API       | như trên                          | REVIEW     | integration API 223/223            | —                                           |
| F03-04 UI        | như trên                          | REVIEW     | web 78/78                          | sửa thông tin lead, kéo thả thẻ             |
| F03-05 QA        | như trên                          | REVIEW     | E2E 26/26; security review 10 điểm | demo                                        |

## Gate F03

| Tiêu chí (plan)              | Kết quả                                                          |
| ---------------------------- | ---------------------------------------------------------------- |
| Gửi lặp không tạo hồ sơ thừa | đạt (khóa theo cơ sở + liên hệ; test 6 request song song)        |
| Phân lead đúng phạm vi       | đạt (round-robin trong cơ sở; test chia đều)                     |
| Lịch sử chuyển trạng thái    | đạt (dòng thời gian chỉ ghi thêm, trigger database)              |
| Không mất nguồn              | đạt (nguồn + UTM giữ khi gộp; gộp không xóa dữ liệu)             |
| Blocker                      | Q09/GAP-06 (chưa dùng), Facebook/Zalo/TikTok (Q08, INT-03/04/05) |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 175, api 7, web 78 · integration: api 223, database 18 · E2E 26/26 (DB mới, giả lập CI) · gitleaks: no leaks. CI: xem HANDOVER.

## Review bảo mật F03

Reviewer độc lập (đọc code): 5 medium, 5 low, không critical/high. Đã sửa 8 (gồm cả 5 medium) test-first, 7 test fail trước khi sửa. Ghi nhận không sửa ở D-041: gộp nhiều cấp, audit form công khai không lấy mẫu.

## Tồn đọng

- UI chưa có: đổi giáo viên chính của lớp (API có), sửa phòng, sửa lớp, tạo buổi bổ sung.
- Nhắc lịch qua Zalo/email, đồng bộ Google Calendar: chưa có tích hợp.
- F03: chưa sửa thông tin lead trên UI (API có), chưa kéo thả thẻ (dùng ô chuyển bước), chưa chấm điểm lead (CRM-07), chưa chi phí mỗi lead (CRM-08), chưa nhắc việc qua email/Zalo, chưa bàn giao CSKH, chưa test đầu vào (GAP-01), chưa form trên website (F04).
- Học viên chưa mở học liệu trên cổng học viên (LMS-41 một phần), chưa có nhật ký truy cập, SSO (INT-08).
- Phụ huynh chưa xem điểm danh của con (LMS-38, F10).
- Khi một ghi danh bị cho nghỉ, điểm danh cũ vẫn giữ; chưa có quy tắc hiển thị.
- Tồn đọng F01/F02/F05: UI đổi mật khẩu/MFA, sửa phụ huynh, quét mã độc tệp, backup tự động, Dockerfile.
- Danh sách cơ sở trong form chỉ tải 100 cơ sở đầu (sắp theo mã); DB dev đã tích tụ hơn 100 cơ sở do E2E nên E2E local có thể fail ở bước chọn cơ sở. CI dùng DB mới nên không bị. Cần ô chọn có tìm kiếm khi số cơ sở lớn.
- E2E F08 24/24 trên DB mới (giả lập CI, TZ=UTC); CI GitHub xanh ở commit 692f98f. CI từng đỏ vì axe đọc màu giữa lúc chuyển (transition) — đã chờ animation xong trước khi quét.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em). Q04 (chính sách học vụ, tài chính). Google OAuth, SMS (LMS-06).

## Tiếp theo

Người dùng demo F03, xác nhận D-041 và duyệt phase kế: F04 (website CMS, form lead công khai), F07 (học phí, cần Q04/Q05), F09, F10.
