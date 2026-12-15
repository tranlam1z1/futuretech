# AGENTS.md — Quy chuẩn cho mọi AI Coding Agent

## Đọc trước khi sửa code

1. `docs/PRD_FutureTech_v1.0.md` — phạm vi, nghiệp vụ.
2. `docs/PROJECT_ARCHITECTURE_FutureTech.md` — kiến trúc, chuẩn kỹ thuật.
3. `docs/IMPLEMENTATION_PLAN_FutureTech.md` — thứ tự, task, Quality Gate.
4. `docs/PROJECT_STATUS.md`, `docs/HANDOVER.md`, `docs/DECISION_LOG.md`.

Quyết định người dùng đã xác nhận > đề xuất chưa xác nhận. Không sửa 3 tài liệu nguồn để hợp thức hóa code.

## Quy tắc

- Chỉ npm + npm Workspaces + Turborepo; một `package-lock.json` ở root; dependency nội bộ dùng semver, không `workspace:*`. CI dùng `npm ci`.
- Modular monolith. Controller -> use case -> domain policy -> repository port. Domain không import NestJS/Prisma/UI. `apps/web` không import `database`/`backend-core`.
- TypeScript strict, không `@ts-ignore`, hạn chế `any`.
- Deny by default; kiểm tra quyền + scope + quan hệ đối tượng ở server. Không log mật khẩu, token, dữ liệu trẻ em.
- Không commit secret hoặc dữ liệu thật. Seed chỉ dữ liệu giả, chạy lại được.
- Schema đổi qua migration. Không `db push` production, không reset DB, không migration phá dữ liệu khi chưa được xác nhận.
- Không tự đổi framework, dependency lớn, scope, priority, chính sách thanh toán/bảo mật: ghi Decision Log và xin duyệt.
- Không chạy code học viên trong API.
- Không tuyên bố pass/DONE nếu chưa chạy lệnh và đọc kết quả. Chưa kiểm được thì ghi BLOCKED/UNVERIFIED.
- Không tự commit/push/deploy khi chưa được phép.
- Dừng ở ranh giới Phase, chờ người dùng duyệt.

## Trạng thái task

TODO, IN_PROGRESS, BLOCKED, REVIEW, UNVERIFIED, DONE. Giữ nguyên Task ID và Requirement ID gốc.
