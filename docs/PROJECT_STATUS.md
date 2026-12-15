# Project Status

Cập nhật: 2026-12-15

## Giai đoạn hiện tại

**F00 — Bootstrap: hoàn thành.** 8/8 task DONE. **Gate G0 đã đạt** (CI pass, 2026-12-15). Dừng ở ranh giới Phase, chờ duyệt F01.
Chưa bắt đầu F01. Chưa có PRD ID nào hoàn thành (0/143).

## Task F00

Chung: Phase F00 · Priority: bắt buộc trước P1 · Requirement ID: không có (nền tảng kỹ thuật).
Acceptance criteria: nguyên văn tại Implementation Plan §4.

| Task                        | Phụ thuộc | Trạng thái | File chính                                      | Bằng chứng                                                                                                                   | Còn lại / Next                          |
| --------------------------- | --------- | ---------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| F00-01 Repo, tài liệu       | —         | DONE       | AGENTS.md, CLAUDE.md, docs/*                    | Inventory: repo chỉ có 3 tài liệu nguồn                                                                                      | —                                       |
| F00-02 Workspaces, Turbo    | 01        | DONE       | package.json, turbo.json, .nvmrc                | `npm ci` trên bản sao sạch: exit 0                                                                                           | —                                       |
| F00-03 Web, API, worker     | 02        | DONE       | apps/_, packages/config-_                       | lint, typecheck, build: exit 0                                                                                               | —                                       |
| F00-04 Compose, env         | 02        | DONE       | compose.yaml, .env.example, backend-core/env.ts | 3 service healthy; S3 ẩn danh trả 403                                                                                        | Mới có local; staging/prod chưa tồn tại |
| F00-05 Prisma, seed         | 04        | DONE       | packages/database                               | migrate deploy + seed trên DB trống; seed 2 lần không trùng; không drift                                                     | —                                       |
| F00-06 API, health, log     | 05        | DONE       | apps/api, apps/worker, packages/contracts       | integration 9/9; Redis tắt → ready 503, live 200; smoke job ok                                                               | —                                       |
| F00-07 Design system, shell | 03        | DONE       | packages/ui, apps/web                           | Playwright 18/18 (desktop, mobile, axe)                                                                                      | Màu/thương hiệu chờ Q01; chưa có UAT    |
| F00-08 CI, scan, README     | 06, 07    | DONE       | .github/workflows/ci.yml, README.md             | [CI run 1](https://github.com/tranlam1z1/futuretech/actions/runs/49456550724) trên `2681f80`: `verify` và `security` success | —                                       |

## Kết quả kiểm thử gần nhất (2026-12-15, Windows 10, Node 26.13.0, Docker 29.9.3, Compose 5.7.1)

| Lệnh                                                    | Kết quả                                    |
| ------------------------------------------------------- | ------------------------------------------ |
| `npm run lint` / `typecheck` / `format:check` / `build` | exit 0                                     |
| `npm run test`                                          | 16/16 (backend-core 5, api 4, ui 3, web 4) |
| `npm run test:integration`                              | 9/9 (api 6, worker 2, database 1)          |
| `npm run test:e2e`                                      | 18/18                                      |
| `npm audit --omit=dev`                                  | 0 vulnerabilities                          |
| `npm audit` (cả dev)                                    | 18 moderate, từ chuỗi phụ thuộc của Jest   |

Bản sao sạch (`npm ci` → lint, format, typecheck, test, build) chạy trước đợt sửa sau review; sau đợt sửa đã chạy lại với toàn bộ build output bị xóa, `package-lock.json` không đổi.

## Review

Một reviewer độc lập (read-only): 0 critical/high, 4 medium, 4 low. Đã sửa cả 8.
Test-first không được áp dụng đầy đủ: phần lớn test F00 viết cùng code, chỉ 4 lỗi sửa sau (nav mobile, NODE_ENV, redaction, response sai định dạng) có RED trước GREEN.

## Tồn đọng

- Branch `feat/F00-bootstrap` chưa merge vào `main`.
- Repo GitHub đang public, có PRD và tài liệu nghiệp vụ: chủ dự án cần xác nhận.
- Shutdown khi có request đang chạy và khi mất Redis: chưa test lúc chạy.
- Chưa có Dockerfile app, Nginx, backup/restore (F01/release).
- Chưa có kiểm tra tương thích OpenAPI (D-006).
- Che log chỉ theo tên key, tối đa 2 cấp: thêm key mới khi thêm dữ liệu nhạy cảm.

## Blocker

F00: không. F01: Q07/D05 (chính sách trẻ em) chặn dữ liệu thật; synthetic data vẫn làm được.

## Công việc tiếp theo — chờ người dùng duyệt F01

F01-01 BA/rule → F01-02 DB/domain → F01-03 API → F01-04 UI → F01-05 QA.
PRD ID: LMS-06, LMS-09, LMS-47, LMS-50, WEB-30, WEB-33, CRM-01, CRM-43, CRM-44, CRM-47.
