# FutureTech

Nền tảng quản lý và đào tạo công nghệ, lập trình, Robotics. Đã có **F00 — Bootstrap** và **F01 — đăng nhập, phân quyền, cơ sở, nhật ký**. Chưa dùng được cho dữ liệu thật (chính sách dữ liệu trẻ em chưa được duyệt).

## Yêu cầu

- Node.js 26.x LTS, npm 11.x (xem `.nvmrc`)
- Docker + Docker Compose

## Chạy từ clone sạch

```bash
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
npm ci
npm run infra:up              # PostgreSQL, Redis, object storage
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

| Dịch vụ                          | Địa chỉ                                       |
| -------------------------------- | --------------------------------------------- |
| Web                              | http://localhost:3000 (trạng thái: `/status`) |
| API                              | http://localhost:3001/api/v1/health/ready     |
| Swagger (không bật ở production) | http://localhost:3001/api/docs                |
| PostgreSQL                       | localhost:5433                                |

Kiểm tra worker (khi `npm run dev` đang chạy): `npm run smoke -w @futuretech/worker`.

## Tài khoản quản trị đầu tiên

Sau khi migrate và `npm run build`:

```bash
npm run admin:create -- --name "Họ tên" --email admin@example.vn
```

Lệnh in mật khẩu tạm một lần. Đăng nhập tại http://localhost:3000/login, đổi mật khẩu rồi thiết lập ứng dụng xác thực. Lưu mã khôi phục: nếu chỉ có một quản trị viên và mất cả điện thoại lẫn mã, hiện chưa có lệnh đặt lại.

Biến `.env` mới so với F00: `MFA_ENCRYPTION_KEY` (xem `.env.example`). Đổi key sẽ làm mọi thiết lập xác thực hai bước mất hiệu lực.

## Object storage

Trình duyệt upload và tải tệp trực tiếp tới `S3_ENDPOINT` bằng URL có chữ ký: địa chỉ này phải truy cập được từ máy người dùng. Storage chỉ nhận CORS từ `APP_ORIGIN`; đổi `APP_ORIGIN` thì chạy lại `npm run infra:up`.

## Sao lưu (local)

```bash
bash infra/scripts/backup.sh
bash infra/scripts/restore-check.sh backups/<file>.dump
```

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm run test                  # unit, không cần Docker
npm run build
npm run test:integration      # cần infra + migration
npx playwright install chromium
npm run test:e2e              # cần infra + build
```

## Cấu trúc

```
apps/web      Next.js        apps/api   NestJS       apps/worker  BullMQ
packages/     backend-core · database · contracts · ui · config-eslint · config-typescript
tests/e2e     Playwright
docs/         PRD, architecture, plan, trạng thái, quyết định
```

## Lưu ý

- Migration mới: `npm run db:migrate:dev -- --name <ten>`. Không dùng `db push` cho production.
- `npm run infra:down` dừng dịch vụ, giữ dữ liệu. Đừng thêm `-v` trừ khi muốn xóa dữ liệu local.
- Giá trị trong `.env.example` chỉ cho local; API từ chối chúng khi `NODE_ENV=production`.
- Production: Nginx theo `infra/nginx/futuretech.conf`, `TRUST_PROXY_HOPS=1`, `APP_ORIGIN` https. Dockerfile cho app chưa có (giai đoạn release).
