# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F04 — Website và CMS: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F04-website`.
PRD ID hoàn thành: 0/143.

## Phase trước

| Phase                         | Trạng thái                 | Nhánh                 |
| ----------------------------- | -------------------------- | --------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt          | `feat/F00-bootstrap`  |
| F01 Identity                  | REVIEW                     | `feat/F01-identity`   |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                     | `feat/F02-people`     |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận  | `feat/F05-curriculum` |
| F06 Học vụ, lịch, điểm danh   | REVIEW; D-035 đã xác nhận  | `feat/F06-academic`   |
| F08 Giảng dạy tại lớp         | REVIEW; D-039 đã xác nhận  | `feat/F08-teaching`   |
| F03 CRM tuyển sinh            | REVIEW; D-041 chờ xác nhận | `feat/F03-crm`        |

Chưa nhánh nào merge vào `main`.

## Task F04

| Task             | PRD ID                                | Trạng thái | Bằng chứng                        | Còn lại                                    |
| ---------------- | ------------------------------------- | ---------- | --------------------------------- | ------------------------------------------ |
| F04-01 BA        | WEB-01..06/12/13/21/22/24/25/28/31/32 | REVIEW     | plan F04; 4 quyết định xác nhận   | D-043 chờ xác nhận; Q01/Q12; INT-09        |
| F04-02 DB/domain | như trên                              | REVIEW     | constraint 20/20                  | —                                          |
| F04-03 API       | như trên                              | REVIEW     | integration API 244/244           | —                                          |
| F04-04 UI        | như trên                              | REVIEW     | web 93/93                         | thư viện media, ảnh, cảm nhận, đa ngôn ngữ |
| F04-05 QA        | như trên                              | REVIEW     | E2E 29/29; security review 9 điểm | demo                                       |

## Gate F04

| Tiêu chí (plan)             | Kết quả                                                          |
| --------------------------- | ---------------------------------------------------------------- |
| Nội dung nháp không public  | đạt (API công khai chỉ đọc bản đã đăng; test + E2E)              |
| Form hợp lệ tạo lead có UTM | đạt (E2E: form web → lead với chiến dịch)                        |
| Responsive                  | đạt trên desktop và mobile (E2E + axe)                           |
| Không gửi PII vào tracking  | đạt (chỉ nạp sau đồng ý; script không nhận dữ liệu form)         |
| Blocker                     | Q01 (thương hiệu), Q12 (thông tin công khai), INT-09 (tài khoản) |

## Kiểm thử gần nhất (2026-12-16, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 182, api 7, web 93 · integration: api 244, database 20 · E2E 29/29 (DB mới, giả lập CI) · gitleaks: no leaks. CI: xem HANDOVER.

## Review bảo mật F04

Reviewer độc lập (đọc code): 2 medium, 5 low, không critical/high. Đã sửa 6 (2 medium + L1, L3, L4, L5). Không sửa (D-043): CSP chưa có.

## Tồn đọng

- UI chưa có: đổi giáo viên chính của lớp (API có), sửa phòng, sửa lớp, tạo buổi bổ sung.
- Nhắc lịch qua Zalo/email, đồng bộ Google Calendar: chưa có tích hợp.
- F03: chưa sửa thông tin lead trên UI (API có), chưa kéo thả thẻ (dùng ô chuyển bước), chưa chấm điểm lead (CRM-07), chưa chi phí mỗi lead (CRM-08), chưa nhắc việc qua email/Zalo, chưa bàn giao CSKH, chưa test đầu vào (GAP-01), chưa form trên website (F04).
- F04: chưa thư viện media/ảnh (WEB-29), thư viện ảnh/video, cảm nhận, chat, popup; chưa CSP; tracking BLOCKED tới khi có tài khoản; nội dung thật cần Q01/Q12; production cần `TRUST_PROXY_HOPS` ≥ 1.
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

Người dùng demo F04, xác nhận D-041 và D-043, rồi duyệt phase kế: F07 (học phí, cần Q04/Q05), F09, F10.
