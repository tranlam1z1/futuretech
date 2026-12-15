# FutureTech

Nền tảng quản lý và đào tạo công nghệ, lập trình, Robotics. Hiện ở giai đoạn **F00 — Bootstrap**: chưa có chức năng nghiệp vụ, chưa dùng được cho dữ liệu thật.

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
- Dockerfile cho app và Nginx chưa có (thuộc giai đoạn release).
