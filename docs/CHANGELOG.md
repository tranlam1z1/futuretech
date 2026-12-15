# Changelog

## 0.1.0 — chưa phát hành (F00 Bootstrap, Gate G0 đạt 2026-12-15)

### Added

- Monorepo npm Workspaces + Turborepo; TypeScript strict, ESLint, Prettier.
- API NestJS: `/api/v1/health/live|ready`, Swagger, error envelope, request ID, che log.
- Web Next.js: design tokens, app shell 5 khu vực, trạng thái loading/empty/error/success/no permission, `/status`.
- Worker BullMQ: smoke job, retry tối đa 3 lần.
- PostgreSQL + Prisma migration `init_platform`, seed giả chạy lại được.
- Docker Compose: PostgreSQL, Redis, SeaweedFS.
- Test unit/integration/E2E; workflow CI; tài liệu dự án.
