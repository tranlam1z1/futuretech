# Project Status

Cập nhật: 2026-12-16

## Giai đoạn hiện tại

**F10 — Cổng phụ huynh và thông báo: code xong, REVIEW** (chờ demo/UAT, D-045 đã xác nhận). Nhánh `feat/F10-parent-notifications`.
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
| F03 CRM tuyển sinh            | REVIEW; D-041 đã xác nhận | `feat/F03-crm`        |
| F04 Website và CMS            | REVIEW; D-043 đã xác nhận | `feat/F04-website`    |

Chưa nhánh nào merge vào `main`.

## Task F10

| Task             | PRD ID                             | Trạng thái | Bằng chứng                           | Còn lại                             |
| ---------------- | ---------------------------------- | ---------- | ------------------------------------ | ----------------------------------- |
| F10-01 BA        | LMS-35 (trong ứng dụng), LMS-37/38 | REVIEW     | plan F10; D-045                      | D-045 đã xác nhận; Q08              |
| F10-02 DB/domain | như trên                           | REVIEW     | migration `notifications`, ràng buộc | —                                   |
| F10-03 API       | như trên                           | REVIEW     | integration notifications 7/7        | —                                   |
| F10-04 UI        | như trên                           | REVIEW     | web unit 5; axe trong E2E            | email/Zalo/SMS, nhắn tin, ảnh/video |
| F10-05 QA        | như trên                           | REVIEW     | E2E assessment mở rộng               | security review độc lập chưa chạy   |

## Gate F10

| Tiêu chí (plan)                       | Kết quả                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| Không lộ dữ liệu con khác             | đạt (integration: phụ huynh con khác 404; liên kết bị thu hồi mất thông báo)      |
| Sự kiện lặp không gửi trùng           | đạt (đăng lại điểm, gửi lại báo cáo: không thêm thông báo)                        |
| Lỗi provider hiển thị trạng thái thật | đạt theo cách khác: chưa có provider, màn hình ghi rõ email/Zalo/SMS chưa kết nối |
| Blocker                               | Q07/Q08                                                                           |

## Kiểm thử gần nhất (2026-12-16, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 192, api 7, web 98 · integration: api 261, database 24 · E2E 30/30 (DB mới, TZ=UTC). Chưa chạy gitleaks và security review độc lập cho F10.

## Tồn đọng

- F10: chưa email/Zalo ZNS/SMS (CRM-17, INT-04, INT-13), chưa nhắn tin giáo viên–phụ huynh, ảnh/video trong báo cáo, nhắc lịch, báo đã đọc theo kênh, outbox/thử lại (chưa cần vì chỉ có kênh trong ứng dụng).
- F09: chưa câu kéo thả và mã code (cần môi trường chạy riêng), chưa tải tệp bài nộp, chưa cuộc thi/huy hiệu (LMS-30..32), chưa rubric tùy chỉnh theo khóa (LMS-28 P2), chưa file chứng chỉ PDF và kiểm tra chứng chỉ công khai, chưa nhận xét định kỳ gửi phụ huynh (F10), nộp muộn chỉ gắn cờ, trợ giảng chưa xem bài nộp.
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

Người dùng demo F10, rồi duyệt phase kế: F07 (học phí, cần Q04/Q05) hoặc F11.
