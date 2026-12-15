# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F02 — Hồ sơ học viên và phụ huynh: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F02-people`.
Chưa bắt đầu F03. PRD ID hoàn thành: 0/143.

## Phase trước

| Phase         | Trạng thái                       | Nhánh                |
| ------------- | -------------------------------- | -------------------- |
| F00 Bootstrap | DONE, Gate G0 đạt                | `feat/F00-bootstrap` |
| F01 Identity  | REVIEW; D-016, D-020 đã xác nhận | `feat/F01-identity`  |

Chưa nhánh nào merge vào `main`.

## Task F02

| Task             | PRD ID                 | Trạng thái | Bằng chứng                      | Còn lại                   |
| ---------------- | ---------------------- | ---------- | ------------------------------- | ------------------------- |
| F02-01 BA        | LMS-07, LMS-08, CRM-12 | REVIEW     | plan F02; 4 quyết định xác nhận | D-026, D-027 chờ xác nhận |
| F02-02 DB/domain | như trên               | REVIEW     | domain unit; constraint 7/7     | consent/retention chờ Q07 |
| F02-03 API       | như trên               | REVIEW     | integration API 91/91           | —                         |
| F02-04 UI        | như trên               | REVIEW     | web 28/28                       | UAT                       |
| F02-05 QA        | như trên               | REVIEW     | E2E 20/20; security review      | demo                      |

## Gate F02

| Tiêu chí (plan)             | Kết quả                          |
| --------------------------- | -------------------------------- |
| Phụ huynh A không đọc con B | đạt                              |
| Một phụ huynh nhiều con     | đạt                              |
| QR hết hạn bị từ chối       | đạt                              |
| Blocker Q07/D05             | **còn mở: chỉ dùng dữ liệu giả** |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit 93/93 · integration 100/100 · E2E 20/20 · gitleaks history: no leaks. CI: xem HANDOVER.

## Review bảo mật F02

Reviewer độc lập (đọc code): 1 critical, 2 high, 3 medium, 4 low. Đã sửa; 7 test tái hiện fail trước khi sửa. Lỗi critical đã nằm trên nhánh đã push từ commit `0a23dfd`/`2c522ae` đến bản sửa; chưa merge, chưa triển khai.

Không có test riêng: phát hiện 9 (trùng tài khoản) và 10 (thu hồi phiên khi gắn vai trò) nằm trong test gắn tài khoản; tình huống đua giữa cấp mã và thu hồi chưa được tái hiện.

## Tồn đọng

- UI chưa sửa được thông tin phụ huynh (API có).
- Học viên đổi cơ sở chưa lưu lịch sử (CRM-02, P2).
- Giáo viên chưa cấp được mã đăng nhập (chờ F06).
- Giới hạn thử mã theo IP: cả lớp dùng chung mạng gõ sai nhiều có thể bị chặn 15 phút.
- Tồn đọng F01: xem lịch sử git của file này; UI đổi mật khẩu/MFA, backup tự động, Dockerfile.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em). Google OAuth và SMS (LMS-06).

## Tiếp theo

Người dùng demo F02 và duyệt phase kế: theo plan, F05 (chương trình, học liệu) và F03 (CRM tuyển sinh) đều mở được.
