# Project Status

Cập nhật: 2026-12-16

## Giai đoạn hiện tại

**F09 — Bài tập, đánh giá, chứng chỉ: code xong, REVIEW** (chờ demo/UAT, D-044 đã xác nhận). Nhánh `feat/F09-assessment`.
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

## Task F09

| Task             | PRD ID                         | Trạng thái | Bằng chứng                            | Còn lại                             |
| ---------------- | ------------------------------ | ---------- | ------------------------------------- | ----------------------------------- |
| F09-01 BA        | LMS-25/26/27/29/33, LMS-28 mẫu | REVIEW     | plan F09; D-044                       | D-044 đã xác nhận; Q10              |
| F09-02 DB/domain | như trên                       | REVIEW     | constraint test; domain unit 9        | —                                   |
| F09-03 API       | như trên                       | REVIEW     | integration assessment 10/10          | —                                   |
| F09-04 UI        | như trên                       | REVIEW     | web unit 4; axe trong E2E             | kéo thả, mã code, tải tệp, cuộc thi |
| F09-05 QA        | như trên                       | REVIEW     | E2E assessment; xem kiểm thử bên dưới | security review độc lập chưa chạy   |

## Gate F09

| Tiêu chí (plan)          | Kết quả                                                                    |
| ------------------------ | -------------------------------------------------------------------------- |
| Nộp đúng ghi danh        | đạt (integration: người ngoài lớp 404, ghi danh DROPPED bị chặn)           |
| Quyền chấm               | đạt (giáo viên khác lớp, cơ sở khác, trợ giảng, học viên bị từ chối)       |
| Công bố điểm có audit    | đạt (`grades.published`, `submission.graded`/`grade_corrected`)            |
| Chứng chỉ đúng điều kiện | đạt (từ chối khi thiếu chuyên cần/điểm; một chứng chỉ mỗi ghi danh)        |
| Blocker                  | Q10/GAP-08 (mẫu chứng chỉ, rubric, chuẩn hoàn thành): dùng giá trị đề xuất |

## Kiểm thử gần nhất (2026-12-16, local)

lint, typecheck, format, build: exit 0 · unit: ui 3, backend-core 192, api 7, web 97 · integration: api 254, database 23 · E2E 30/30 (DB mới, TZ=UTC; một lần chạy song song có 2 bước quá 5 giây, chạy lại xanh). Chưa chạy gitleaks và security review độc lập cho F09.

## Tồn đọng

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

Người dùng demo F09, rồi duyệt phase kế: F10 (phụ huynh, thông báo; cần Q08) hoặc F07 (học phí, cần Q04/Q05).
