# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F08 — Giảng dạy tại lớp: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F08-teaching`.
PRD ID hoàn thành: 0/143.

## Phase trước

| Phase                         | Trạng thái                | Nhánh                 |
| ----------------------------- | ------------------------- | --------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap`  |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`   |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                    | `feat/F02-people`     |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận | `feat/F05-curriculum` |
| F06 Học vụ, lịch, điểm danh   | REVIEW; D-035 đã xác nhận | `feat/F06-academic`   |

Chưa nhánh nào merge vào `main`.

## Task F08

| Task             | PRD ID          | Trạng thái | Bằng chứng                               | Còn lại                           |
| ---------------- | --------------- | ---------- | ---------------------------------------- | --------------------------------- |
| F08-01 BA        | LMS-01/02/21/41 | REVIEW     | plan F08; 4 quyết định xác nhận          | D-039 chờ xác nhận; INT-08 còn mở |
| F08-02 DB/domain | như trên        | REVIEW     | domain unit; constraint 16/16            | —                                 |
| F08-03 API       | như trên        | REVIEW     | integration API 187/187                  | —                                 |
| F08-04 UI        | như trên        | REVIEW     | web 64/64                                | —                                 |
| F08-05 QA        | như trên        | REVIEW     | E2E 24/24; security review (5 phát hiện) | demo                              |

## Gate F08

| Tiêu chí (plan)                           | Kết quả                                                   |
| ----------------------------------------- | --------------------------------------------------------- |
| Giáo viên mở đúng bài của buổi mình       | đạt (cửa sổ xem 7 ngày trước, dạy từ 1 giờ trước)         |
| Bản đã dạy không đổi khi công bố bản mới  | đạt (trigger database; ghim khi bắt đầu hoặc lưu tiến độ) |
| Link ngoài chỉ mở khi tên miền được duyệt | đạt (mặc định chặn; admin duyệt)                          |
| Không tự tạo điểm danh                    | đạt (test)                                                |
| Blocker                                   | SSO website, nhật ký truy cập của học viên (INT-08, Q07)  |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 143, api 7, web 64 · integration: api 187 · E2E 24/24 · gitleaks: no leaks. CI: xem HANDOVER.

## Review bảo mật F08

Reviewer độc lập (đọc code): 2 medium, 3 low, không critical/high. Đã sửa 2 medium (ghim phiên bản khi giáo viên lưu tiến độ; trợ giảng không ghi đè tiến độ) test-first, 2 test fail trước khi sửa. 3 low ghi nhận ở D-039, không sửa.

## Tồn đọng

- UI chưa có: đổi giáo viên chính của lớp (API có), sửa phòng, sửa lớp, tạo buổi bổ sung.
- Nhắc lịch qua Zalo/email, đồng bộ Google Calendar: chưa có tích hợp.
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

Người dùng demo F08, xác nhận D-039 và duyệt phase kế: F03 (CRM tuyển sinh), F07 (học phí, cần Q04/Q05), F09, F10.
