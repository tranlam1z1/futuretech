# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F01 — Identity, organization, security: code xong, ở trạng thái REVIEW** (chờ người dùng demo/UAT). Nhánh `feat/F01-identity`, chưa merge.
Chưa bắt đầu F02. PRD ID hoàn thành: 0/143 (chi tiết: `traceability/TRACEABILITY.md`).

## F00 — hoàn thành

8/8 task DONE, Gate G0 đạt ([CI](https://github.com/tranlam1z1/futuretech/actions/runs/49456550724)). Chưa merge vào `main`.

## Task F01

| Task             | PRD ID                                      | Trạng thái       | File chính                                        | Bằng chứng                                      | Còn lại                   |
| ---------------- | ------------------------------------------- | ---------------- | ------------------------------------------------- | ----------------------------------------------- | ------------------------- |
| F01-01 BA        | LMS-06/09/47/50, WEB-30/33, CRM-01/43/44/47 | REVIEW           | docs/superpowers/plans/2026-12-15-f01-identity.md | 4 quyết định đã xác nhận                        | D-016 chờ xác nhận        |
| F01-02 DB/domain | như trên                                    | BLOCKED một phần | packages/database, backend-core/identity          | domain unit; constraint 5/5; restore-check pass | consent/retention chờ Q07 |
| F01-03 API       | như trên                                    | REVIEW           | apps/api                                          | integration 68/68                               | Google/OTP chờ credential |
| F01-04 UI        | như trên                                    | REVIEW           | apps/web, packages/ui                             | web 15/15                                       | UAT                       |
| F01-05 QA        | như trên                                    | REVIEW           | tests/e2e, *.int-spec                             | E2E 20/20; security review                      | demo cho người dùng       |

## Gate F01

| Tiêu chí (plan)                         | Kết quả                                    |
| --------------------------------------- | ------------------------------------------ |
| Đăng nhập đúng quyền                    | đạt (ma trận vai trò × endpoint)           |
| Từ chối cross-branch và session bị khóa | đạt                                        |
| Audit không chứa secret                 | đạt                                        |
| Restore thử                             | đạt, local, thủ công                       |
| Blocker Q07/D05                         | **còn mở: không nhập dữ liệu trẻ em thật** |

## Kiểm thử gần nhất (2026-12-15, local)

lint, typecheck, format, build: exit 0 · unit 75/75 · integration 75/75 · E2E 20/20 · `npm audit --omit=dev`: 0 · gitleaks history: no leaks.
CI: xem `HANDOVER.md`.

## Review bảo mật F01

Reviewer độc lập (đọc code): 2 high, 4 medium, 4 low. Đã sửa cả 10, mỗi lỗi có test fail trước.

## Tồn đọng

- Khóa tạm theo tài khoản có thể bị lợi dụng (D-020, cần quyết định).
- UI chưa có chỗ tự đổi mật khẩu, tạo lại mã khôi phục, đổi thiết bị xác thực (hiện nhờ admin đặt lại).
- Chỉ một admin mà mất điện thoại và mã khôi phục: chưa có lệnh cứu.
- `infra/nginx` mới kiểm cú pháp, chưa chạy với app; chưa có Dockerfile.
- Backup thủ công, không mã hóa.
- Trang cài đặt trên điện thoại: bảng phải cuộn ngang.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em, consent, retention). Google OAuth và SMS credential (LMS-06).

## Tiếp theo

Người dùng demo F01 và duyệt F02 (hồ sơ học viên, phụ huynh).
