# Handover

Phiên 2026-12-15.

## Vừa hoàn thành

F02 code xong (REVIEW). Chi tiết: `PROJECT_STATUS.md`.

## Git

`feat/F00-bootstrap` → `feat/F01-identity` → `feat/F02-people` (mỗi nhánh tách từ nhánh trước), đã push, chưa merge.

## Lệnh đã chạy

`lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`, `format:check`, `db:migrate:dev` (people), gitleaks.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run db:migrate:deploy`.

## Quyết định mới

D-023 → D-027. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-027.

## Lưu ý

- Quy tắc truy cập phụ huynh nằm ở `backend-core/src/people/application/{guardians,portal}.ts`; sửa phải chạy people.int-spec.
- Tài khoản học viên (`users.kind = STUDENT`) không xuất hiện trong quản trị tài khoản.

## Task tiếp theo

Chờ người dùng duyệt phase kế (F03 hoặc F05).
