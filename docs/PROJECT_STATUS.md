# Project Status

Cập nhật: 2026-12-16

## Giai đoạn hiện tại

**F11 — Migration và liên thông: code xong phần không phụ thuộc PSE, REVIEW** (chờ demo/UAT, D-046 đã xác nhận). Nhánh `feat/F11-migration`.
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

Chưa nhánh nào merge vào `main`.

## Task F11

| Task             | PRD ID                 | Trạng thái | Bằng chứng                                  | Còn lại                                           |
| ---------------- | ---------------------- | ---------- | ------------------------------------------- | ------------------------------------------------- |
| F11-01 BA        | CRM-03, CRM-46, LMS-43 | REVIEW     | plan F11; D-046                             | D-046 đã xác nhận; Q02                            |
| F11-02 DB/domain | như trên               | REVIEW     | migration `import_jobs`, CHECK; database 26 | cột PSE, nhập lớp/công nợ (F07), đối soát công nợ |
| F11-03 API       | như trên               | REVIEW     | integration integrations 13/13              | webhook, API mở (LMS-48, CRM-46)                  |
| F11-04 UI        | như trên               | REVIEW     | web unit 5; axe trong E2E                   | —                                                 |
| F11-05 QA        | như trên               | REVIEW     | E2E integrations desktop + mobile           | security review độc lập chưa chạy                 |
| LMS-48           | đồng bộ hai chiều      | BLOCKED    | —                                           | cần hệ thống ngoài, hợp đồng API, Q02             |

## Gate F11

| Tiêu chí (plan)               | Kết quả                                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| Chạy lại không trùng          | đạt (chạy lại cùng file: `existing`, không tạo; hai lần nhập cùng lúc chỉ tạo một lần)     |
| Số hồ sơ khớp                 | một phần: báo cáo từng lần nhập (dòng/tạo/đã có/lỗi); học viên khớp. Lớp và công nợ chưa   |
| Rollback rehearsal            | một phần: nhập thật là một transaction, có lỗi thì không ghi; chưa diễn tập xóa lô đã nhập |
| Không dùng dữ liệu thật ở dev | đạt (chỉ dữ liệu giả trong test)                                                           |
| Blocker                       | Q02 Critical (không có export/API PSE), INT-01/14, F07                                     |

## Kiểm thử gần nhất (2026-12-16, local)

lint, typecheck, format, build: exit 0 · unit: backend-core 207, api 7, web 103 · integration: api 274/274 (DB mới `futuretech_f11`), database 26/26 · E2E 32 passed, 2 skipped có sẵn (DB mới, TZ=UTC). Trên DB test cũ `cms.int-spec` đỏ 2 test do danh sách công khai bị cắt ở 100 (không liên quan F11). Chưa chạy gitleaks và security review độc lập cho F11.

## Tồn đọng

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
