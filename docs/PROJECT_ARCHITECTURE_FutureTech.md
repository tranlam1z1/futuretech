# FutureTech — Project Architecture & Engineering Standards

**Version:** 1.1-draft | **Date:** 2026-12-15 | **Status:** PROPOSED — npm đã được chốt; các quyết định kỹ thuật khác giữ nguyên trạng thái

Tài liệu đồng hành: `PRD_FutureTech_v1.0.md` (20 chương, danh mục yêu cầu tại mục 8). PRD là nguồn chính thức về phạm vi; tài liệu này đề xuất cách triển khai, không thay đổi ưu tiên P1/P2/P3. Chưa kiểm chứng API, chi phí hosting hoặc phiên bản thư viện thực tế. Không coi cấu trúc dưới đây là repository đã được tạo.

## 1. Architectural decisions

| ADR | Quyết định đề xuất | Lý do / điều kiện xem xét lại |
|---|---|---|
| ADR-001 | Modular monolith, monorepo | Quy mô khảo sát 300 học viên, 50 lớp, 2 cơ sở hướng tới 4; giảm chi phí vận hành. Tách dịch vụ khi có nhu cầu tải hoặc cách ly rõ ràng. |
| ADR-002 | Một PostgreSQL, phân module sở hữu bảng | Giao dịch nhất quán giữa học vụ, CRM, LMS; không truy cập trực tiếp repository của module khác. |
| ADR-003 | Một tên miền, reverse proxy /api | Đăng nhập thống nhất, giảm CORS; website công khai và portal có ranh giới quyền riêng. |
| ADR-004 | API REST, hợp đồng OpenAPI | Client sinh tự động; không chia sẻ ORM model cho browser. |
| ADR-005 | Worker riêng, Redis/BullMQ | Tác vụ gửi thông báo, import, đối soát không chặn request; Redis không là nguồn dữ liệu nghiệp vụ. |
| ADR-006 | Object storage private | Học liệu, bài nộp, hồ sơ không đặt trong public folder. |
| ADR-007 | Không tự xây kế toán hoặc video streaming ở P1 | MISA vẫn là hệ thống kế toán; tích hợp theo hợp đồng được xác minh. |
| ADR-008 | Không chạy code học viên trong API | Monaco chỉ là editor; sandbox thực thi tách biệt ở P3 sau security review. |
| ADR-009 | npm + npm Workspaces + Turborepo (CONFIRMED) | Package manager đã được người dùng chốt; một package-lock.json tại root. |

## 2. Technology stack

| Layer | Công nghệ | Quy chuẩn |
|---|---|---|
| Runtime | Node.js LTS, TypeScript strict | Pin phiên bản runtime, package manager và lockfile khi bootstrap |
| Workspace | npm Workspaces, Turborepo | Một lockfile; cache build/test; không circular dependency |
| Web | Next.js App Router, React | SSR/SSG cho CMS công khai; portal xác thực không cache dữ liệu riêng |
| UI | Tailwind CSS, shadcn/ui, Lucide | Design tokens, responsive, accessibility |
| Client data | TanStack Query, Zustand | Query cho server state; Zustand chỉ UI state |
| Forms | React Hook Form, Zod | Validate UX phía client, kiểm tra lại ở server |
| Editors | Tiptap, Monaco | HTML sanitize; Monaco P3, không tự thực thi code |
| API | NestJS, REST, Swagger/OpenAPI | DTO validation, guards, error filters, API versioning |
| DB | PostgreSQL, Prisma | Migration có review; SQL bổ sung cho constraint đặc thù |
| Queue/cache | Redis, BullMQ | Retry có giới hạn, idempotency, dead-letter/reconciliation |
| Storage | S3-compatible | Private bucket, signed URL ngắn hạn, quarantine upload |
| Auth | Server-side session, cookie HttpOnly/Secure/SameSite | CSRF protection, revoke session, MFA quyền cao |
| AI | Provider adapter, AI SDK tùy tương thích | P3; giới hạn chi phí, human review, không gửi PII trẻ em mặc định |
| Test | Vitest (web), Jest (Nest), Playwright | Integration test PostgreSQL thật; test quyền chéo cơ sở |
| Quality | ESLint, Prettier, TypeScript | CI bắt buộc lint/typecheck/test/build |
| Infra | Docker Compose, Nginx | Dev local; production single host hoặc managed services tùy SLA |
| CI/CD | GitHub Actions | Staging trước production, approval, immutable image |
| Observability | Pino, OpenTelemetry, Sentry | Redact PII/token; correlation ID; cảnh báo lỗi |

Không dùng Kubernetes, Kafka, Elasticsearch, GraphQL hay microservices ở P1 nếu chưa có bằng chứng cần thiết. Phiên bản chính xác, nhà cung cấp cloud và ngân sách là TBD; kiểm tra compatibility, license và security advisories trước khi pin.

## 3. System context

```mermaid
flowchart TD
 U[Browser: public / staff / teacher / student / parent] --> N[Nginx TLS]
 N --> W[Next.js web]
 N --> A[NestJS API]
 W --> A
 A --> D[(PostgreSQL)]
 A --> R[(Redis)]
 A --> S[Private object storage]
 R --> J[Worker]
 J --> D
 J --> S
 J --> E[External adapters: MISA / Zalo / Facebook / email / payment]
```

Worker dùng chung application services, không gọi HTTP vòng lại nếu không cần. External callbacks vào endpoint riêng, xác thực chữ ký trước khi enqueue. Website chỉ đọc projection nội dung đã công bố.

## 4. Repository structure

```text
futuretech/
├── apps/
│   ├── web/
│   │   ├── src/app/
│   │   │   ├── (public)/           # website, CMS public pages
│   │   │   ├── (auth)/             # login, recovery
│   │   │   ├── staff/              # CRM, academic, finance, HR, admin
│   │   │   ├── teacher/            # timetable, teaching, assessment
│   │   │   ├── student/            # learning, submission
│   │   │   └── parent/             # progress, feedback, fees
│   │   ├── src/features/           # domain-specific UI
│   │   ├── src/components/         # shared app UI
│   │   ├── src/lib/                # API client, auth, formatting
│   │   └── tests/
│   ├── api/
│   │   ├── src/main.ts
│   │   ├── src/app.module.ts
│   │   ├── src/modules/            # bounded business modules
│   │   ├── src/common/             # guards, filters, interceptors
│   │   ├── src/config/
│   │   └── test/
│   └── worker/
│       ├── src/main.ts
│       ├── src/processors/
│       └── test/
├── packages/
│   ├── backend-core/               # shared server application/domain services
│   ├── database/
│   │   ├── prisma/schema.prisma
│   │   ├── prisma/migrations/
│   │   └── src/                    # server-only DB client
│   ├── contracts/                  # OpenAPI generated types/client
│   ├── ui/                         # design system
│   ├── config-eslint/
│   ├── config-typescript/
│   └── test-utils/
├── infra/
│   ├── docker/
│   ├── nginx/
│   └── scripts/                    # backup, restore, deploy
├── docs/
│   ├── PRD_FutureTech_v1.0.md
│   ├── PROJECT_ARCHITECTURE_FutureTech.md
│   ├── adr/
│   ├── api/
│   ├── data/
│   ├── runbooks/
│   └── traceability/
├── tests/e2e/
├── .github/workflows/
├── .env.example
├── .gitignore
├── compose.yaml
├── package-lock.json
├── turbo.json
├── package.json
├── README.md
└── AGENTS.md
```

Route groups Next.js không tạo URL; staff/teacher/student/parent là segment thực. Các route ví dụ là đề xuất, đối chiếu screen inventory PRD mục 10 trước khi tạo. Không tạo thư mục rỗng hàng loạt cho P3.

### 4.1 Module template

```text
packages/backend-core/src/academic/
  domain/          # entities, policies, state transitions
  application/     # use cases, ports, commands/queries
  infrastructure/  # Prisma repositories, adapters
  index.ts         # public module interface
apps/api/src/modules/academic/
  academic.module.ts
  academic.controller.ts
  dto/
  presenters/
  academic.controller.spec.ts
```

Controller -> application use case -> domain policy -> repository port. Infrastructure implements port. Domain không import NestJS, Prisma hoặc UI. API và worker chỉ import public interfaces. Với CRUD đơn giản có thể gộp lớp domain/application, không tạo abstraction vô ích. Không import backend-core/database vào web. Enforce bằng ESLint boundaries và CI.

## 5. Domain map and ownership

| Module | Sở hữu dữ liệu / trách nhiệm | Phụ thuộc hợp lệ |
|---|---|---|
| identity | User, session, role, permission, scope | organization |
| organization | Cơ sở, phòng, đơn vị | — |
| cms | Trang, tin, media công bố | storage, identity |
| marketing | Campaign, attribution | CRM public interface |
| admissions | Lead, interaction, trial, test đầu vào | marketing reference, academic |
| people | Hồ sơ học viên, phụ huynh, liên kết xác minh | identity |
| academic | Chương trình, lớp, enrollment, session, attendance, học bù/bảo lưu | people, organization |
| learning | Curriculum version, lesson, resource, assignment, submission, grade, certificate | academic, storage |
| customer-care | Tương tác, phản hồi, tái ký | people, academic, billing |
| billing | Hợp đồng, khoản phải thu, thu phí, hoàn phí, đối soát | people, academic, integrations |
| inventory | Asset, kit/component, stock movement, session checkout/checkin | academic, organization |
| workforce | Employee, shift, teaching work record, pay grade, KPI, payroll snapshot | academic, organization |
| notifications | Template, preference, delivery log | domain events |
| reporting | Read models, export jobs | public queries/events |
| integrations | Provider adapters, external IDs, webhook inbox | domain interfaces |
| audit | Append-only action log | domain events |
| ai / coding / competitions | Nghiệp vụ nâng cao P3 theo PRD | learning, sandbox adapter |

Không dùng role làm module. Cổng phụ huynh và giáo viên là presentation của các module, không tạo hồ sơ học viên hoặc điểm danh thứ hai. Giai đoạn từng feature giữ theo mã gốc WEB/CRM/LMS/INT tại PRD mục 8; module tồn tại không có nghĩa toàn bộ feature của nó thuộc P1.

## 6. Database standards

- ID UUID, tên bảng/cột snake_case, timestamps timestamptz UTC; hiển thị Asia/Ho_Chi_Minh. Ngày nghiệp vụ không có giờ dùng date.
- Tiền VND lưu integer minor units/bigint hoặc numeric chính xác, không float; serialize bigint/decimal theo hợp đồng API.
- Dùng foreign key, unique/check constraints; index theo query thực tế (branch_id, status, date, owner_id). Không index tất cả cột.
- Scope cơ sở áp dụng theo quan hệ nghiệp vụ, không mặc định mọi bảng đều có branch_id. Một học viên có thể học nhiều cơ sở; quyền truy cập dựa enrollment/assignment.
- Không mặc định multi-tenant SaaS: hiện là một tổ chức nhiều cơ sở. Nếu bán cho nhiều tổ chức, cần ADR riêng về tenant isolation và migration.
- Soft delete cho dữ liệu có nhu cầu phục hồi; chứng từ, audit, điểm đã công bố dùng reversal/version/amendment thay vì xóa lịch sử.
- Transaction cho enrollment, attendance, stock, billing; optimistic version cho chỉnh sửa đồng thời. Kiểm tra xung đột lịch trong transaction, constraint/range lock phù hợp để tránh race.
- Outbox ghi cùng transaction với thay đổi nghiệp vụ; worker xử lý at-least-once, dedupe theo event_id. Không cam kết exactly-once.

### 6.1 Logical relationships

```mermaid
erDiagram
 BRANCH ||--o{ CLASS : hosts
 STUDENT ||--o{ ENROLLMENT : has
 CLASS ||--o{ ENROLLMENT : includes
 CLASS ||--o{ SESSION : schedules
 SESSION ||--o{ ATTENDANCE : records
 ENROLLMENT ||--o{ ATTENDANCE : attends
 STUDENT ||--o{ GUARDIAN_LINK : linked
 GUARDIAN ||--o{ GUARDIAN_LINK : verifies
 SESSION ||--o{ EQUIPMENT_LOAN : uses
 ASSET ||--o{ EQUIPMENT_LOAN : tracks
 SESSION ||--o{ TEACHING_WORK : records
 SESSION ||--o{ SESSION_LESSON : assigns
 LESSON_VERSION ||--o{ SESSION_LESSON : references
 ENROLLMENT ||--o{ SUBMISSION : submits
```

Đây là ERD logic rút gọn, không thay thế data dictionary PRD mục 11. Asset có thể là thiết bị định danh hoặc vật tư theo số lượng; cần bảng movement riêng cho vật tư và linh kiện. Ràng buộc attendance phải khớp lớp của session và enrollment.

## 7. API contract

Base `/api/v1`. Ví dụ: `GET /classes`, `POST /classes/{id}/sessions`, `PUT /sessions/{id}/attendance`, `POST /sessions/{id}/equipment-loans`, `POST /equipment-loans/{id}/return`, `POST /leads/{id}/assign`, `POST /submissions/{id}/publish-grade`.

- JSON request/response, ISO 8601 timestamps, pagination có giới hạn; allowlist sort/filter.
- Error: `{ "code": "SCHEDULE_CONFLICT", "message": "Lịch bị trùng", "requestId": "...", "details": [] }`.
- 400 validation, 401 unauthenticated, 403 forbidden, 404 absent/concealed resource, 409 conflict, 429 rate limit, 503 unavailable. Không trả stack trace.
- Idempotency-Key cho thao tác tài chính, import, webhook hoặc thao tác có nguy cơ gửi lặp; key gắn actor/action/payload hash, lưu kết quả bền vững.
- OpenAPI sinh client và contract test trong CI; thay đổi breaking cần version/migration plan.
- Upload qua signed URL sau kiểm tra quyền; finalize xác minh object size/type/checksum, scan trước khi cho đọc.

## 8. Critical workflows and consistency

| Workflow | Technical invariant | Failure handling |
|---|---|---|
| Lead → enrollment | Dedupe không tự gộp trẻ chỉ theo số điện thoại phụ huynh; giữ nguồn và lịch sử | Review queue; chuyển giao có audit |
| Lịch → buổi dạy | Session riêng từng tiết; chống trùng phòng/giáo viên | Đổi lịch có version, gửi notification qua outbox |
| Điểm danh → tính công | Attendance và teaching work liên kết session; chỉ buổi đủ điều kiện được duyệt tính công | Sửa sau duyệt tạo adjustment, không sửa payroll đã khóa |
| Mượn trả robot | Theo session, người nhận, tình trạng, linh kiện, số lượng; không cho mượn trùng asset | Phiếu chênh lệch, quarantine thiết bị hỏng, quản lý xử lý |
| Học liệu | Quyền theo giáo viên được phân công, lớp, tiết, thời gian và phiên bản bài | Thu hồi quyền khi đổi lịch; URL hết hạn; không hứa chống sao chép tuyệt đối |
| Phụ huynh | Guardian link đã xác minh; chỉ xem dữ liệu con được phép và kết quả đã công bố | Thu hồi liên kết, audit truy cập nhạy cảm |
| Thu phí | Không đánh dấu đã thu chỉ từ redirect; xác minh webhook và đối soát | Dedupe, pending reconciliation, reversal khi hoàn phí |
| Nghỉ việc | Revoke sessions, chuyển lead/lớp/tác vụ, giữ tác giả lịch sử | Báo cáo bàn giao chưa hoàn thành |

## 9. Security and privacy

- Deny by default. Policy = permission + scope + object relationship + state; kiểm tra server-side mọi endpoint, export và background job.
- Session ID ngẫu nhiên, lưu server-side; cookie HttpOnly/Secure/SameSite; CSRF token/origin checks cho mutation. Rotate sau login, revoke khi khóa tài khoản; MFA quyền cao.
- Mật khẩu hash Argon2id; rate limit login, recovery và QR. QR trẻ nhỏ là token ngắn hạn, có phạm vi, không chứa PII; cơ chế cấp mã và xác nhận cần duyệt.
- TLS, secret manager hoặc secret injection, không commit .env; phân quyền DB/storage tối thiểu.
- Sanitize HTML học liệu, CSP, validate upload theo nội dung, giới hạn kích thước, malware scan, không phục vụ file active content cùng origin nếu chưa an toàn.
- Không ghi token, mật khẩu, dữ liệu trẻ em vào logs/analytics; audit actor/action/object/scope/time/requestId, dữ liệu thay đổi đã redact.
- Consent, retention, quyền truy cập/xóa/xuất dữ liệu và xử lý sự cố cần chính sách pháp lý được duyệt. PRD dẫn NĐ 13/2023; phải rà soát pháp luật hiện hành trước go-live.
- AI: không gửi PII trẻ em mặc định; tài liệu truy xuất theo quyền; output untrusted; giáo viên duyệt trước công bố; không cho model tự thực hiện hành động đặc quyền.
- Code execution P3: sandbox riêng, không mount host/docker socket, non-root, giới hạn CPU/RAM/time/output, filesystem tạm, network deny mặc định; security review trước phát hành.

## 10. Integration and migration

Adapter interface theo nghiệp vụ; không để SDK vendor lan vào domain. MISA, PSE ONE/VSD, Zalo, Facebook, TikTok, email, payment và coding/robotics external theo INT-01–14 của PRD. Chưa xác minh API, sandbox, hạn mức, phí hoặc quyền truy cập.

Webhook inbox lưu external event ID, signature verification, replay protection; retry exponential backoff có jitter, giới hạn lần thử, dead-letter và màn đối soát. Không log raw payload chứa PII mặc định.

Migration: inventory dữ liệu -> export hợp lệ -> mapping legacy IDs -> dry run staging -> dedupe review -> đối soát học viên/lớp/công nợ -> approval -> cutover -> kiểm tra -> rollback theo kế hoạch. Không dùng dữ liệu trẻ thật trong dev; staging dùng dữ liệu giả hoặc đã khử định danh theo chính sách.

## 11. Frontend engineering

- Public website SSR/SSG; metadata, sitemap, canonical, tracking có consent phù hợp. Portal không index, không cache cross-user.
- Feature folder gồm components, hooks, api, schemas, tests; không gọi fetch tùy tiện trong component.
- Design tokens: color, spacing, typography, radius, focus; bảng có filter/pagination, form có validation và trạng thái loading/empty/error/no permission.
- Vietnamese default, chuẩn bị i18n khi cần; hỗ trợ desktop/tablet/mobile. Luồng trẻ nhỏ ít bước, mục tiêu thao tác rõ, không dùng gamification gây áp lực.
- UI hide action theo permission để dễ dùng nhưng không thay thế authorization server.
- Tiptap lưu nội dung có version; sanitize khi render; YouTube embed theo chính sách riêng tư và quyền nội dung.

## 12. Local development and configuration

Các lệnh dưới đây là contract đề xuất cho repository tương lai, chưa chạy kiểm chứng:

```bash
npm ci
docker compose up -d postgres redis storage
npm run db:migrate:dev
npm run db:seed
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

Bootstrap lần đầu tạo lockfile bằng npm install rồi commit; các script phải được định nghĩa trong package.json. Seed dữ liệu giả, không dùng mật khẩu mặc định production. Local storage có thể dùng MinIO hoặc dịch vụ tương thích đã kiểm tra license.

| Environment variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection |
| REDIS_URL | Queue/cache/session |
| APP_ORIGIN | Canonical origin |
| SESSION_SECRET | Session signing secret nếu cần |
| S3_ENDPOINT / S3_BUCKET | Object storage |
| S3_ACCESS_KEY / S3_SECRET_KEY | Storage credentials |
| SENTRY_DSN / OTEL_EXPORTER_OTLP_ENDPOINT | Observability |
| PROVIDER_* | Optional integration credentials |

Validate env lúc startup; chỉ public config không nhạy cảm dùng NEXT_PUBLIC_. Dev/staging/prod tách DB, Redis, bucket, credentials.

### 12.1 npm Workspaces — cấu hình root

Ví dụ `package.json` (cần cài Turbo, Prettier và khai báo scripts tương ứng tại từng workspace):

```json
{
  "name": "futuretech",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "test:e2e": "turbo run test:e2e",
    "format": "prettier --write .",
    "db:migrate:dev": "npm run db:migrate:dev -w @futuretech/database",
    "db:seed": "npm run db:seed -w @futuretech/database",
    "db:generate": "npm run db:generate -w @futuretech/database"
  }
}
```

- Bootstrap: `npm install -D turbo prettier` tại root; commit package-lock.json. Các lần cài đặt tái lập dùng `npm ci`.
- Đặt tên workspace theo scope `@futuretech/*`, khai báo dependency nội bộ bằng phiên bản semver tương thích với package local; không dùng giao thức `workspace:*`.
- Cài dependency riêng: `npm install <package> -w apps/web`. Chạy riêng: `npm run dev -w apps/web` hoặc `npm run dev -w apps/api`.
- Pin Node.js và npm khi bootstrap; khai báo engines và packageManager theo phiên bản đã kiểm thử. Không tạo lockfile riêng trong từng workspace.
- Turbo dev: persistent, cache false; build: dependsOn ^build, khai báo outputs theo từng ứng dụng; migration và seed không cache.

## 13. CI/CD and deployment

GitHub Actions dùng setup-node với cache npm và package-lock.json ở root, sau đó `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Docker build context là root monorepo; copy root manifest, lockfile và các workspace manifest trước `npm ci`, sau đó copy source và build. Runtime image chỉ chứa artifact và dependency cần thiết; kiểm thử workspace symlink và Prisma generated client trước phát hành. Không dùng package manager khác trong Docker hoặc CI.


PR -> lint/typecheck -> unit -> integration (ephemeral PostgreSQL/Redis) -> OpenAPI compatibility -> build -> E2E -> dependency/secret/image scan -> staging -> UAT -> manual approval -> production.

Production Nginx TLS -> web/API containers; worker không public port. PostgreSQL/Redis/storage ưu tiên managed nếu ngân sách cho phép; nếu self-host phải có volume, backup ngoài máy, monitoring. Single host không có HA; không tuyên bố SLA khi chưa có thiết kế dự phòng.

Migration production chạy job riêng `prisma migrate deploy` sau backup/compatibility review; không dùng db push. Expand-contract cho thay đổi schema. Rollback app bằng image trước đó khi schema tương thích; nếu không, dùng forward fix hoặc restore theo kế hoạch có đánh giá mất dữ liệu.

Health endpoints liveness/readiness, graceful shutdown worker, queue backlog alerts. Backup mã hóa, kiểm tra restore định kỳ. RPO/RTO, SLA, retention và tải đồng thời TBD; PRD đề xuất p95 dưới 2 giây cho thao tác thông thường, cần load test trước cam kết.

## 14. Testing and definition of done

| Test | Coverage |
|---|---|
| Unit | Domain policies, state transitions, money/stock calculations |
| Integration | DB constraints, transactions, concurrency, permissions, outbox |
| Contract | OpenAPI, provider mocks, webhook signatures |
| E2E | Lead -> enrollment -> lesson -> parent; equipment; fee reconciliation |
| Security | Cross-branch IDOR, guardian isolation, CSRF, XSS, upload, revoked sessions |
| Performance | Giờ vào lớp, điểm danh đồng thời, báo cáo/export, queue backlog |
| Recovery | Backup restore, failed job replay, migration rollback rehearsal |

Mỗi task có PRD ID, acceptance criteria, test ID, scope, migration impact. Done khi review pass, CI pass, quyền và ngoại lệ được test, docs cập nhật, không còn lỗi critical/high chưa xử lý; UAT cho nghiệp vụ bắt buộc. Không tuyên bố đã test khi chỉ viết code.

## 15. Implementation sequence

1. Foundation: workspace, CI, auth, organization, RBAC, audit, DB, storage, design system.
2. P1 vertical slices theo PRD: website/lead, tuyển sinh, hồ sơ, lớp/lịch/điểm danh, học liệu, portal, thu phí và báo cáo thuộc P1. Mỗi slice hoàn chỉnh UI/API/DB/test.
3. P2: các feature mở rộng theo danh mục gốc, gồm học cụ/nhân sự/automation khi được phân kỳ tương ứng. Đề xuất nâng quản lý học cụ lên P1 vẫn cần duyệt.
4. P3: AI, coding, online course, competitions theo ưu tiên xác nhận; không bật trước security/privacy review.
5. Migration, UAT, training, go-live và hypercare theo từng release.

Không ước lượng sprint hoặc ngày phát hành khi chưa biết đội ngũ, ngân sách và backlog đã duyệt.

## 16. AGENTS.md — nội dung đề xuất cho Claude Code

- Chỉ sử dụng npm và npm Workspaces; cập nhật package-lock.json khi thay đổi dependency; CI dùng npm ci.
- Đọc PRD và architecture trước khi sửa code. Không tự thay đổi scope hoặc priority.
- Chọn một vertical slice có requirement ID; lập plan ngắn, liệt kê file và test trước khi thực hiện.
- Không tạo dữ liệu giả để che lỗi API; mock chỉ ở dev/test có nhãn rõ.
- Tuân thủ module boundaries, server authorization, transaction và audit.
- Không tự đổi framework, dependency lớn, schema destructive, payment policy hoặc security policy; tạo ADR và xin duyệt.
- Không commit secrets hoặc dữ liệu thật; không chạy destructive command trên production.
- Chạy lint/typecheck/test/build phù hợp; báo rõ lệnh đã chạy, lỗi còn lại và phần chưa kiểm chứng.
- Cập nhật traceability: PRD ID -> module -> API -> screen -> test -> PR/commit.

## 17. Open decisions / blockers

| ID | Nội dung cần chốt | Ảnh hưởng |
|---|---|---|
| D01 | Tên FutureTech/8-bit, domain chính thức | Branding, deployment |
| D02 | P1/P2 học cụ, test đầu vào, thanh toán | Backlog, release gate |
| D03 | Export/API PSE và MISA, provider credentials | Migration/integration |
| D04 | Quy tắc lương, thưởng, học phí, hoàn phí | Workforce/billing |
| D05 | Chính sách trẻ em, consent, QR, retention | Security/legal |
| D06 | Cloud, ngân sách, SLA, RPO/RTO, peak load | Infrastructure |
| D07 | Video hosting, quyền nội dung, giới hạn upload | Storage/cost |
| D08 | Phiên bản dependency, license, compatibility | Bootstrap |
| D09 | AI provider, sandbox, chi phí và đánh giá | P3 |

## 18. Review status

Đã đối chiếu kiến trúc với PRD mục 2, 4–7, 10–18 và giữ danh mục yêu cầu mục 8 làm nguồn traceability. Chưa tạo source code, chưa chạy benchmark, chưa kiểm tra dependency/provider thực tế, chưa có phê duyệt khách hàng. Tài liệu này đủ làm baseline thảo luận kỹ thuật và lập kế hoạch bootstrap, không phải chứng nhận production readiness.

## 19. Change log

- v1.1: Chốt npm, npm Workspaces và Turborepo; đồng bộ cây thư mục, lệnh local, cấu hình root, CI/CD, Docker và AGENTS.md. Không thay đổi phạm vi PRD hoặc các công nghệ khác.
