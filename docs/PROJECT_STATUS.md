# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F05 — Chương trình và kho học liệu: code xong, REVIEW** (chờ demo/UAT). Nhánh `feat/F05-curriculum`.
PRD ID hoàn thành: 0/143. Chưa bắt đầu F03, F04, F06.

## Phase trước

| Phase                         | Trạng thái                | Nhánh                |
| ----------------------------- | ------------------------- | -------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap` |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`  |
| F02 Hồ sơ học viên, phụ huynh | REVIEW; D-027 đã xác nhận | `feat/F02-people`    |

Chưa nhánh nào merge vào `main`.

## Task F05

| Task             | PRD ID                 | Trạng thái | Bằng chứng                      | Còn lại             |
| ---------------- | ---------------------- | ---------- | ------------------------------- | ------------------- |
| F05-01 BA        | LMS-03, 11, 12, 13, 14 | REVIEW     | plan F05; 4 quyết định xác nhận | D-031 chờ xác nhận  |
| F05-02 DB/domain | như trên               | REVIEW     | domain unit; trigger bất biến   | quét mã độc chưa có |
| F05-03 API       | như trên               | REVIEW     | integration API 116/116         | SCORM/H5P BLOCKED   |
| F05-04 UI        | như trên               | REVIEW     | web 36/36                       | UAT                 |
| F05-05 QA        | như trên               | REVIEW     | E2E 22/22; security review      | demo                |

## Gate F05

| Tiêu chí (plan)                   | Kết quả                                                               |
| --------------------------------- | --------------------------------------------------------------------- |
| Version đã công bố bất biến       | đạt (trigger database)                                                |
| URL hết hạn                       | đạt                                                                   |
| XSS bị chặn                       | đạt (lọc khi ghi và đọc)                                              |
| Giáo viên ngoài phạm vi không đọc | đạt                                                                   |
| Blocker Q06/D07                   | một phần: chưa có quyền theo khung giờ (F06), chưa chọn hạ tầng video |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit 135/135 · integration 127/127 · E2E 22/22 · gitleaks: no leaks. CI: xem HANDOVER.

## Review bảo mật F05

Reviewer độc lập (đọc code): 1 high, 5 medium, 4 low. Đã sửa cả 10. Race giữa hai lần xác nhận cùng tệp không tái hiện được bằng test (test pass cả trước khi sửa). Giới hạn upload mới chặn số tệp dở, chưa có hạn mức dung lượng; tệp mồ côi do dùng lại URL upload chưa được dọn (cần lifecycle rule ở storage).

## Tồn đọng

- Chưa quét mã độc tệp tải lên.
- Chưa có quyền theo thời gian (BR-09), chờ F06.
- Database chưa có unique index cho "một bản công bố, một bản mở" (hiện khóa ở application).
- Tồn đọng F01/F02: UI đổi mật khẩu/MFA, sửa phụ huynh, backup tự động, Dockerfile.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em). Google OAuth, SMS (LMS-06). Miền riêng cho SCORM/H5P.

## Tiếp theo

Người dùng demo F05 và duyệt phase kế: F06 (học vụ, lịch, điểm danh; cần F02 và F05) hoặc F03 (CRM tuyển sinh).
