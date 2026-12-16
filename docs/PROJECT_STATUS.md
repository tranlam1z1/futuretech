# Project Status

Cập nhật: 2026-12-16

## Giai đoạn hiện tại

**F07 — Học phí và hợp đồng: code xong, REVIEW** (chờ demo/UAT; D-048 đã xác nhận, D-049 chờ xác nhận). Nhánh `feat/F07-billing`.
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

Mọi nhánh đã merge vào `main` (fast-forward, `1149488`, 2026-12-16). Phase vẫn REVIEW: chưa UAT.

## Task F07

| Task             | PRD ID                 | Trạng thái | Bằng chứng                                    | Còn lại                                  |
| ---------------- | ---------------------- | ---------- | --------------------------------------------- | ---------------------------------------- |
| F07-01 BA        | CRM-24, CRM-25, CRM-26 | REVIEW     | plan F07; D-048                               | D-048 đã xác nhận; Q04/Q05               |
| F07-02 DB/domain | như trên               | REVIEW     | migration `billing*`; money.spec; database 29 | bảo lưu, chuyển lớp tính lại tiền, combo |
| F07-03 API       | như trên, CRM-41       | REVIEW     | integration billing 23/23                     | xuất báo cáo, hóa đơn điện tử (P2)       |
| F07-04 UI        | như trên               | REVIEW     | web unit 6; 3 màn; E2E                        | cổng phụ huynh (D-048 để ngoài)          |
| F07-05 QA        | như trên               | REVIEW     | E2E assessment mở rộng (giá → hợp đồng → thu) | security review độc lập đã chạy; đã sửa  |

## Gate F07

| Tiêu chí (plan)         | Kết quả                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| Thu lặp không nhân đôi  | đạt (cùng khóa: một phiếu, kể cả gửi đồng thời; 5 lần thu đủ đồng thời chỉ 1 thành công) |
| Tổng tiền đúng VND      | đạt (số nguyên, ràng buộc DB, đợt cộng đúng tổng)                                        |
| Không tự khóa học do nợ | đạt (công nợ không đổi ghi danh)                                                         |
| Quyền kế toán           | đạt (cơ sở khác 404, vai trò khác 403, hoàn phí chỉ quản lý)                             |
| Blocker                 | Q04/Q05 (chính sách), thanh toán online P2/TBD                                           |

## Kiểm thử gần nhất (2026-12-16, local, sau phân trang F07)

lint, typecheck, format:check, build: exit 0 · unit: backend-core 223, web 114, api 7, ui 3 · integration: api 308/308, lệnh `test:integration` exit 0 (DB `futuretech_f07p`) · E2E 34 passed, 2 skipped có sẵn (DB mới `futuretech_e2e_f07p2`, TZ=UTC) · gitleaks (51 commit): không phát hiện.

Lần đỏ đã gặp, chạy lại thì xanh, chưa rõ nguyên nhân: (1) một lần integration đỏ 2 test (hủy hợp đồng đua với thu tiền; tài khoản chưa đăng nhập xong), chạy lại 2 lần 308/308 và riêng billing 6 lần 26/26; (2) một lần E2E `integrations` đỏ vì màn đăng nhập báo "Không kết nối được máy chủ", chạy lại cả bộ 34/34.

Security review độc lập (bản sửa F07 và phân trang): không CRITICAL/HIGH/MEDIUM, 3 LOW; đã sửa 2, còn 1 (xem Tồn đọng). Hai bản sửa đó chưa được review lại.

## Tồn đọng

- F07: danh sách hợp đồng và công nợ chưa có ô tìm kiếm; tổng và dòng của danh sách công nợ đọc bằng các truy vấn rời, có thể lệch nhau khi đang thu tiền đồng thời (chỉ ảnh hưởng hiển thị).
- F07: chính sách hoàn phí/bảo lưu/chuyển lớp chưa chốt (Q04); bảng giá và ưu đãi thật chưa có (Q05); chưa combo, ưu đãi tự động, hóa đơn điện tử (CRM-27), thanh toán online, ký số, nhắc nợ, cổng phụ huynh xem học phí (LMS-39/40), tư vấn viên lập hợp đồng.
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

Người dùng demo F07, rồi quyết định: UAT hay bắt đầu P2.
