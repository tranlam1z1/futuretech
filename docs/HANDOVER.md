# Handover

Phiên 2026-12-15.

## Vừa hoàn thành

F00 xong: 8/8 task DONE, Gate G0 đạt. F00-08 đóng theo [CI run 1](https://github.com/tranlam1z1/futuretech/actions/runs/49456550724) trên `2681f80` (`verify`, `security`: success). Chi tiết và số liệu: `PROJECT_STATUS.md`.

## File

Toàn bộ repo ngoài 3 tài liệu nguồn là file mới, commit trên nhánh `feat/F00-bootstrap` (người dùng duyệt). 3 tài liệu nguồn không bị sửa; tiến độ theo dõi ở PROJECT_STATUS thay vì tick checkbox trong plan.

## Lệnh đã chạy

`npm install`, `npm ci` (bản sao sạch), `npm run infra:up`, `db:migrate:dev -- --name init_platform`, `db:migrate:deploy`, `db:seed`, `lint`, `typecheck`, `test`, `test:integration`, `build`, `test:e2e`, `dev` + worker `smoke`, gitleaks, `npm audit`.

## Trạng thái máy local

- `.env` được tạo từ `.env.example` (giá trị local).
- 3 container `futuretech-*` đang chạy; dừng bằng `npm run infra:down`.
- Không còn process dev nào của phiên này.

## Quyết định mới

D-002 → D-011 trong `DECISION_LOG.md`; D-002, D-003, D-004, D-006 chờ xác nhận.

## Lưu ý

- Trên Windows, dừng `npm run dev` bằng công cụ ngoài terminal có thể để sót process con; kiểm tra port 3000/3001.
- Jest sandbox `process.env`: integration test đọc `.env` bằng `util.parseEnv`.
- Git Bash đổi đường dẫn khi mount Docker: dùng `MSYS_NO_PATHCONV=1`.
- `NODE_ENV` bắt buộc cho API và worker.

## Task tiếp theo

Người dùng duyệt F01 (và quyết định merge `feat/F00-bootstrap` vào `main`), rồi bắt đầu F01-01. Docs đóng G0 đã commit và push (`f17751d`).
