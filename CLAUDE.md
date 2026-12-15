# CLAUDE.md

@AGENTS.md

## Dự án

FutureTech / 8-bit: quản lý và đào tạo công nghệ, lập trình, Robotics cho trẻ 5–18. Một tổ chức, nhiều cơ sở.

## Stack

Node 26 LTS, TypeScript strict · Next.js App Router, React, Tailwind, shadcn-style UI, Lucide, TanStack Query · NestJS REST/OpenAPI · PostgreSQL + Prisma · Redis + BullMQ · S3-compatible (SeaweedFS local) · Jest (API), Vitest, Playwright · Docker Compose.

## Cấu trúc

`apps/{web,api,worker}`, `packages/{backend-core,database,contracts,ui,config-eslint,config-typescript}`, `tests/e2e`.

## Lệnh

```bash
cp .env.example .env
npm ci
npm run infra:up
npm run db:migrate:deploy && npm run db:seed
npm run dev
npm run lint && npm run typecheck && npm run test && npm run build
npm run test:integration   # cần infra
npm run test:e2e           # cần infra + build
npm run admin:create -- --name "Admin" --email a@example.test   # cần build
```

Migration mới khi dev: `npm run db:migrate:dev -- --name <ten>`.

## Bắt đầu phiên

Đọc CLAUDE.md, PROJECT_STATUS.md, HANDOVER.md, DECISION_LOG.md; `git status`; đối chiếu docs với code; tiếp tục task chưa xong.

## Kết thúc phiên

Cập nhật PROJECT_STATUS.md, HANDOVER.md (file đổi, lệnh đã chạy, kết quả thật, blocker, task tiếp theo), DECISION_LOG.md, CHANGELOG.md.

## Cấm

Commit secret; reset/xóa dữ liệu; `db push` production; pnpm/Yarn/Bun; mock để giả backend đã chạy; đánh dấu DONE không có bằng chứng.
