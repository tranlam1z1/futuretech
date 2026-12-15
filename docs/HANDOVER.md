# Handover

Phiên 2026-12-15.

## Vừa hoàn thành

F05 code xong (REVIEW). Chi tiết: `PROJECT_STATUS.md`.

## Git

`feat/F00-bootstrap` → `feat/F01-identity` → `feat/F02-people` → `feat/F05-curriculum`, đã push, chưa merge.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo; storage có tệp giả. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run infra:up`, `npm run db:migrate:deploy`.

## Quyết định mới

D-028 → D-031. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-031.

## Lưu ý

- Prisma bỏ điều kiện quan hệ rỗng (`{ course: {} }`) khi nằm trong `OR`.
- Component dùng hook trong `packages/ui` cần `'use client'`.
- URL upload còn hạn 15 phút: tệp đã xác minh phải nằm ở key khác.

## Task tiếp theo

Chờ người dùng duyệt phase kế (F06 hoặc F03).
