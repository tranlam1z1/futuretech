# Handover

Phiên 2026-12-15.

## Vừa hoàn thành

F01 code xong (REVIEW). Chi tiết: `PROJECT_STATUS.md`.

## Git

Nhánh `feat/F01-identity` (tách từ `feat/F00-bootstrap`), đã push. Chưa merge nhánh nào vào `main`.

## Lệnh đã chạy

`lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`, `format:check`, `db:migrate:dev` (identity, restrict_branch_delete), `backup.sh`, `restore-check.sh`, `nginx -t`, gitleaks, `npm audit`.

## Trạng thái máy local

- `.env` có thêm `MFA_ENCRYPTION_KEY`.
- DB dev có tài khoản và cơ sở giả do E2E tạo (`e2e-*@example.test`); DB `futuretech_test` cho integration test.
- 3 container `futuretech-*` đang chạy (`npm run infra:down` để dừng).

## Quyết định mới

D-012 → D-022. Chờ xác nhận: D-016 → D-019, D-021. Mở: D-020.

## Lưu ý

- Máy khác hoặc clone mới: copy `.env.example` thành `.env` (hoặc thêm `MFA_ENCRYPTION_KEY`), chạy `db:migrate:deploy`.
- Component dùng hook trong `packages/ui` cần `'use client'`: chỉ `build` phát hiện được.
- Integration test dùng DB `<tên>_test` và xóa key `rl:*` trong Redis local.

## Task tiếp theo

F02-01 sau khi người dùng duyệt. Cần Q07 trước khi dùng dữ liệu thật.
