# Project Status

Cập nhật: 2026-12-16

## Giai đoạn hiện tại

**F12 — Báo cáo: code xong phần không phụ thuộc F07, REVIEW** (chờ demo/UAT, D-047 đã xác nhận). Nhánh `feat/F12-reporting`.
PRD ID hoàn thành: 0/143.

## Phase trước

| Phase                         | Trạng thái                | Nhánh                           |
| ----------------------------- | ------------------------- | ------------------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap`            |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`             |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                    | `feat/F02-people`               |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận | `feat/F05-curriculum`           |
| F06 Học vụ, lịch, điểm danh   | REVIEW; D-035 đã xác nhận | `feat/F06-academic`             |
| F08 Giảng dạy tại lớp         | REVIEW; D-039 đã xác nhận | `feat/F08-teaching`             |
| F03 CRM tuyển sinh            | REVIEW; D-041 đã xác nhận | `feat/F03-crm`                  |
| F04 Website và CMS            | REVIEW; D-043 đã xác nhận | `feat/F04-website`              |
| F09 Bài tập, chứng chỉ        | REVIEW; D-044 đã xác nhận | `feat/F09-assessment`           |
| F10 Cổng phụ huynh, thông báo | REVIEW; D-045 đã xác nhận | `feat/F10-parent-notifications` |
| F11 Migration, liên thông     | REVIEW; D-046 đã xác nhận | `feat/F11-migration`            |

Chưa nhánh nào merge vào `main`.

## Task F12

| Task             | PRD ID                 | Trạng thái | Bằng chứng                                  | Còn lại                                     |
| ---------------- | ---------------------- | ---------- | ------------------------------------------- | ------------------------------------------- |
| F12-01 BA        | CRM-38, CRM-39, CRM-40 | REVIEW     | plan F12; D-047                             | D-047 đã xác nhận (gồm định nghĩa KPI); Q11 |
| F12-02 DB/domain | như trên               | REVIEW     | truy vấn trực tiếp, không bảng mới; spec    | doanh thu, chi phí/lead, CAC (F07, CRM-08)  |
| F12-03 API       | như trên               | REVIEW     | integration reports 8/8; quyền reports:read | —                                           |
| F12-04 UI        | như trên               | REVIEW     | web unit 4; axe trong E2E                   | xuất Excel/PDF (CRM-42, P2)                 |
| F12-05 QA        | như trên               | REVIEW     | E2E reports desktop + mobile                | security review độc lập chưa chạy           |
| CRM-41           | báo cáo tài chính      | BLOCKED    | —                                           | cần F07                                     |

## Gate F12

| Tiêu chí (plan)                 | Kết quả                                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Số liệu khớp nguồn              | đạt trên dữ liệu test (lead, gọi, ghi danh, sĩ số, tái đăng ký đối chiếu tay); chưa đối chiếu dữ liệu thật |
| Mẫu số 0 là N/A                 | đạt (API trả `null`, UI hiện N/A, test cả hai)                                                             |
| Scope báo cáo                   | đạt (cơ sở ngoài quyền: 404; vai trò không có `reports:read`: 403; lead đã gộp không tính)                 |
| Toàn bộ P1 đã duyệt có evidence | chưa: còn F07, CRM-41, pilot/UAT, các PRD ID chưa làm (PRD ID hoàn thành 0/143 vì chưa ai duyệt)           |
| Blocker                         | Q11, công thức KPI, scope release, F07                                                                     |

## Kiểm thử gần nhất (2026-12-16, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 210, api 7, web 107 · integration: api 282/282 (DB mới `futuretech_f12`), database 26/26 · E2E 34 passed, 2 skipped có sẵn (DB mới `futuretech_e2e_f12`, TZ=UTC). Chưa chạy gitleaks và security review độc lập cho F12.

## Tồn đọng

- F12: chưa báo cáo tài chính (CRM-41), doanh thu/CAC (F07, chi phí chiến dịch CRM-08), xuất Excel/PDF và gửi định kỳ (CRM-42), drill-down, báo cáo tiến độ theo khóa (có theo lớp ở F11), pilot/UAT thật. Định nghĩa KPI đã được xác nhận cùng D-047.
- F11: chưa đọc cột PSE ONE (Q02), chưa nhập lớp/công nợ (F07), chưa webhook và API mở có khóa, chưa diễn tập hoàn tác lô nhập, chưa nhập Google Sheets trực tiếp (chỉ CSV), xuất chỉ học viên, báo cáo chưa có "thời gian học" và chưa lọc theo khóa/cơ sở trên UI.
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

Người dùng demo F11 rồi duyệt phase kế: F07 (học phí, cần Q04/Q05) hoặc F12 (cần F07).
