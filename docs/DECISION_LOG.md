# Decision Log

Trạng thái: **Đã xác nhận** (người dùng chốt) · **Chờ xác nhận** (đã áp dụng ở mức đảo ngược được) · **Mở** (chưa quyết).

## D-001 — Stack và package manager

- Ngày: 2026-12-15 · Trạng thái: **Đã xác nhận** (master prompt, ADR-009).
- Bối cảnh: bootstrap. Phương án: theo architecture §2 / khác.
- Chọn: theo architecture; chỉ npm. Lý do: người dùng chốt. Ảnh hưởng: toàn dự án.

## D-002 — Phiên bản pin khi bootstrap (giải quyết D08)

- 2026-12-15 · **Chờ xác nhận**
- Node 26.13.0 (LTS), npm 11.20.0, TypeScript 6.0.3, Next 16.5.1, React 19.3.1, Tailwind 4.3.5, NestJS 12.6.3, Prisma 7.10.1, BullMQ 6.7.14, ioredis 6.2.0, Turbo 2.11.14, ESLint 10.17.0, Jest 30.5.2, Vitest 5.1.2, Playwright 1.66.0. Bản chính xác nằm trong `package-lock.json`.
- Không chọn TypeScript 7: `typescript-eslint` và `@nestjs/swagger` chưa hỗ trợ.
- Không chọn Prisma 8: tag `latest` trên npm đang là release candidate (8.0.0-rc.43).
- Ảnh hưởng: nâng cấp các bản trên cần chạy lại toàn bộ gate.

## D-003 — NestJS 12 (ESM) chạy test bằng Jest

- 2026-12-15 · **Chờ xác nhận**
- Phương án: (a) NestJS 11 CommonJS + Jest ổn định; (b) NestJS 12 + Jest `--experimental-vm-modules`; (c) NestJS 12 + Vitest (trái architecture).
- Chọn (b): giữ Jest như architecture, không khởi đầu trên major cũ. Rủi ro: cờ Node còn experimental. Nếu gây lỗi, chuyển (c) và cập nhật architecture qua phê duyệt.

## D-004 — SeaweedFS làm object storage local

- 2026-12-15 · **Chờ xác nhận**
- Phương án: MinIO (bản community ngừng phát hành image), SeaweedFS (Apache-2.0), Garage (AGPL).
- Chọn SeaweedFS `4.57`, chỉ dùng qua S3 API nên đổi provider không sửa code. Production chưa chọn (D06).

## D-005 — Port PostgreSQL local 5433

- 2026-12-15 · Đã áp dụng. Máy dev đã có tiến trình chiếm 5432. Đổi bằng `POSTGRES_PORT` và `DATABASE_URL`.

## D-006 — Contract API viết bằng Zod, chưa sinh client từ OpenAPI

- 2026-12-15 · **Chờ xác nhận**
- ADR-004 muốn client sinh tự động. `openapi-typescript` 7.13 yêu cầu TypeScript `^5`, xung đột D-002.
- Tạm: `packages/contracts` viết schema tay, web validate response lúc chạy, API test kiểm tra theo cùng schema. Xem lại ở F01-03 khi có endpoint nghiệp vụ. Chưa có bước kiểm tra tương thích OpenAPI trong CI.

## D-007 — Chưa cài thư viện chưa dùng

- 2026-12-15 · Đã áp dụng. Zustand, React Hook Form, `class-validator` sẽ thêm ở F01 (form, DTO đầu tiên). `packages/test-utils` chưa tạo vì chưa có gì dùng chung. UI theo mẫu shadcn viết trong `packages/ui`, không chạy CLI.

## D-008 — Override `effect` 3.22.6

- 2026-12-15 · Đã áp dụng; audit runtime 0, migrate/generate chạy được.
- Prisma CLI 7.10.1 pin `effect` 3.20.0 có advisory GHSA-7589-6fvf-x4pw (ReDoS). Bỏ override khi Prisma nâng bản.

## D-009 — Chính sách install script

- 2026-12-15 · Đã áp dụng. Cho phép: `prisma`, `@prisma/engines`, `@swc/core`. Từ chối: `@scarf/scarf` (telemetry), `@parcel/watcher`, `msgpackr-extract` (có fallback/prebuilt).

## D-010 — Thực thi trên repo hiện tại; commit trên `feat/F00-bootstrap`

- 2026-12-15 · **Đã xác nhận** (người dùng cho phép commit nhánh mới và push). Trước đó làm trên `main`, không commit. PROJECT_STATUS đóng vai trò sổ tiến độ.

## D-011 — `NODE_ENV` bắt buộc

- 2026-12-15 · Đã áp dụng (sau review). Không mặc định `development` để deployment quên biến không bật Swagger hoặc nhận secret mẫu.

## Mâu thuẫn / lệch giữa tài liệu (chưa sửa tài liệu nguồn)

| ID   | Nội dung                                                                        | Ảnh hưởng           | Đề xuất                                                |
| ---- | ------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------ |
| C-01 | Plan §10 gán LMS-43 (báo cáo tiến độ) vào F11 (migration); F12 mới là reporting | Trung bình, F11/F12 | Chuyển DEV-LMS-43 sang F12 khi PO duyệt                |
| C-02 | Sơ đồ §3 chỉ có F03→F04, phần chữ F04 phụ thuộc F01, F03, F05                   | Thấp                | Theo phần chữ: làm F05 trước F04                       |
| C-03 | Master prompt yêu cầu `docs/DECISION_LOG.md`; architecture §4 có `docs/adr/`    | Thấp                | Dùng một Decision Log; tạo `docs/adr/` khi cần ADR dài |
| C-04 | CRM-17 (gửi SMS/Zalo/email) là P1 nhưng tích hợp INT-04/13 phase TBD, Q08 mở    | Cao, F10            | PO chốt provider trước F10                             |

## Câu hỏi mở từ PRD chặn các phase sau

Q07/D05 (chính sách trẻ em: chặn dữ liệu thật từ F01), Q02 (PSE: F11), Q04/Q05 (F06/F07), Q06 (F05/F08). Chưa câu nào chặn F00.
