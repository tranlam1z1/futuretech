# Handover

Phiên 2026-12-15.

## Vừa hoàn thành

F08 code xong (REVIEW). Chi tiết: `PROJECT_STATUS.md`.

## Git

`feat/F00-bootstrap` → `F01-identity` → `F02-people` → `F05-curriculum` → `F06-academic` → `F08-teaching`, đã push, chưa merge.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run db:migrate:deploy` (migration có `CREATE EXTENSION btree_gist`, cần quyền tạo extension), `npm run build`.

## Quyết định mới

D-036 → D-039. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-039.

## Lưu ý

- Quyền học vụ nằm ở `backend-core/src/academic/application/access.ts`; sửa phải chạy academic.int-spec.
- Lock lớp theo thứ tự id (`lockClasses`) để tránh deadlock.
- Test dùng ngày tương đối so với hôm nay (giờ Việt Nam); đừng đóng cứng ngày.
- Quyền giảng dạy: `teaching/application/lessons.ts`; cửa sổ ở `teaching/domain/windows.ts`; allowlist ở `hosts.ts`. Ghim phiên bản: `academic/application/pin.ts` (bắt đầu, hoàn thành, lưu tiến độ).
- Prisma bỏ điều kiện quan hệ rỗng trong `OR`.

## Task tiếp theo

Chờ người dùng duyệt phase kế.
