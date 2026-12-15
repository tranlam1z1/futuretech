# Requirement Traceability

Chuỗi: PRD ID -> module -> API -> screen -> test -> PR/commit.

F00 là nền tảng kỹ thuật, chưa hoàn thành PRD ID nào. Bảng dưới chỉ ghi phần hỗ trợ.

| Task   | Liên quan PRD  | API / Screen                    | Test                                                         | Trạng thái yêu cầu             |
| ------ | -------------- | ------------------------------- | ------------------------------------------------------------ | ------------------------------ |
| F00-06 | NFR-04, NFR-06 | `/api/v1/health/*`, `/api/docs` | `apps/api/test/health.int-spec.ts`, `health.service.spec.ts` | TODO                           |
| F00-07 | WEB-25, NFR-05 | app shell, `/status`            | `tests/e2e/smoke.spec.ts`, `packages/ui/test`                | TODO (WEB-25 nghiệm thu ở F04) |
