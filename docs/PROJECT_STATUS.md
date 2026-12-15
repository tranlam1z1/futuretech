# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F06 — Học vụ, lịch, điểm danh: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F06-academic`.
PRD ID hoàn thành: 0/143.

## Phase trước

| Phase                         | Trạng thái                | Nhánh                 |
| ----------------------------- | ------------------------- | --------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap`  |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`   |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                    | `feat/F02-people`     |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận | `feat/F05-curriculum` |

Chưa nhánh nào merge vào `main`.

## Task F06

| Task             | PRD ID                     | Trạng thái | Bằng chứng                        | Còn lại                               |
| ---------------- | -------------------------- | ---------- | --------------------------------- | ------------------------------------- |
| F06-01 BA        | LMS-16/18/20, CRM-29/30/31 | REVIEW     | plan F06; 4 quyết định xác nhận   | D-035 chờ xác nhận; Q04 còn mở        |
| F06-02 DB/domain | như trên                   | REVIEW     | domain unit 114; constraint 14/14 | —                                     |
| F06-03 API       | như trên                   | REVIEW     | integration API 160/160           | —                                     |
| F06-04 UI        | như trên                   | REVIEW     | web 47/47                         | UI đổi giáo viên chính, sửa phòng/lớp |
| F06-05 QA        | như trên                   | REVIEW     | E2E 22/22; security review        | demo                                  |

## Gate F06

| Tiêu chí (plan)                | Kết quả                                                  |
| ------------------------------ | -------------------------------------------------------- |
| Không trùng lịch trái phép     | đạt (ràng buộc loại trừ trong database)                  |
| Một attendance/buổi/học viên   | đạt (unique + trigger)                                   |
| Đổi giáo viên thu hồi quyền cũ | đạt                                                      |
| Hủy buổi không tính công       | đạt (buổi hủy không điểm danh được; tính công thuộc F21) |
| Blocker Q04                    | **còn mở**: hoàn phí, tự tính số buổi, chính sách học bù |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit 171 · integration 176 · E2E 22/22 · gitleaks: no leaks. CI: xem HANDOVER.

## Review bảo mật F06

Reviewer độc lập (đọc code): 7 medium, 3 low. Đã sửa cả 10; 9 test fail trước khi sửa. Hai lỗi đua (hạn mức lớp, cập nhật sĩ số) đã khóa nhưng không có test tái hiện riêng.

## Tồn đọng

- UI chưa có: đổi giáo viên chính của lớp (API có), sửa phòng, sửa lớp, tạo buổi bổ sung.
- Nhắc lịch qua Zalo/email, đồng bộ Google Calendar: chưa có tích hợp.
- Phụ huynh chưa xem điểm danh của con (LMS-38, F10).
- Khi một ghi danh bị cho nghỉ, điểm danh cũ vẫn giữ; chưa có quy tắc hiển thị.
- Tồn đọng F01/F02/F05: UI đổi mật khẩu/MFA, sửa phụ huynh, quét mã độc tệp, backup tự động, Dockerfile.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em). Q04 (chính sách học vụ, tài chính). Google OAuth, SMS (LMS-06).

## Tiếp theo

Người dùng demo F06 và duyệt phase kế: F03 (CRM tuyển sinh), F07 (học phí, cần Q04/Q05), F08 (giảng dạy tại lớp).
