# FutureTech — Implementation Plan & Coding Roadmap

**Version:** 1.0-draft | **Date:** 2026-12-15 | **Status:** Ready for bootstrap only; business release requires approval.

## 1. Baseline và nguyên tắc
Nguồn: `PRD_FutureTech_v1.0.md` mục 5–18 và `PROJECT_ARCHITECTURE_FutureTech.md` v1.1 mục 1–19. PRD quyết định phạm vi, architecture quyết định kỹ thuật; plan này đề xuất thứ tự thực hiện. npm đã chốt; các quyết định khác giữ trạng thái đề xuất. Không sửa hai file nguồn. Không có repository thực tế để kiểm tra; mọi task bắt đầu ở TODO. Không tự nâng P2 lên P1, không coi tích hợp TBD là đã cam kết. Không đặt ngày phát hành khi chưa có đội ngũ/velocity.

## 2. Stack và quy tắc triển khai
Node.js LTS + TypeScript strict, npm Workspaces + Turborepo; Next.js App Router, React, Tailwind, shadcn/ui, TanStack Query, Zustand, React Hook Form/Zod; NestJS REST/OpenAPI; PostgreSQL/Prisma; Redis/BullMQ; private S3-compatible storage; server-side session cookie HttpOnly/Secure/SameSite, CSRF; Pino/OpenTelemetry/Sentry; Vitest/Jest/Playwright; Docker Compose/Nginx/GitHub Actions. Pin phiên bản tương thích sau thử nghiệm; một package-lock.json root; dependency nội bộ semver, không workspace:*.

```text
futuretech/
  apps/{web,api,worker}/
  packages/{backend-core,database,contracts,ui,config-eslint,config-typescript,test-utils}/
  infra/{docker,nginx,scripts}/
  docs/{adr,api,data,runbooks,traceability}/
  tests/e2e/
  .github/workflows/
  AGENTS.md
  CLAUDE.md
  README.md
  .env.example
  package.json
  package-lock.json
  turbo.json
  compose.yaml
```
CLAUDE.md là đề xuất bổ sung: yêu cầu đọc AGENTS.md và ba tài liệu trước khi code. Không tạo workspace rỗng nếu chưa cần, nhưng giữ đường dẫn chuẩn. Không trộn ORM vào UI; module sở hữu bảng và expose application interface. Không chạy code học viên trong API.

## 3. Roadmap và dependency
```mermaid
flowchart TD
 F00[Bootstrap] --> F01[Identity & organization]
 F01 --> F02[People]
 F01 --> F05[Curriculum]
 F02 --> F03[Admissions]
 F03 --> F04[Website CMS]
 F02 --> F06[Academic]
 F05 --> F06
 F03 --> F07[Billing]
 F06 --> F07
 F06 --> F08[Teaching]
 F08 --> F09[Assessment]
 F09 --> F10[Parent & notifications]
 F07 --> F11[Migration & integration]
 F10 --> F11
 F11 --> F12[Reporting & P1 pilot]
 F12 --> P2[P2 extensions]
 P2 --> P3[P3 advanced]
```
Các nhánh độc lập có thể chạy song song sau khi contract được duyệt. Fxx là work package, không phải sprint có thời lượng cố định. Sau bootstrap đo capacity, ước lượng từng task, chia sprint 1–2 tuần nếu phù hợp; không cam kết số sprint. Mỗi package có checkpoint demo và UAT theo vai trò.

## 4. F00 — Bootstrap (bắt đầu ngay)
- [ ] F00-01 Kiểm tra repository, git status, file hiện có; nếu đã có code, lập inventory, không ghi đè. Đưa ba tài liệu vào docs; tạo AGENTS.md, CLAUDE.md, decision log, backlog status.
- [ ] F00-02 Kiểm tra Node/npm/Docker/Git; chọn Node LTS và npm tương thích; ghi engines/packageManager, pin version; khởi tạo root private workspaces và Turbo.
- [ ] F00-03 Tạo web Next App Router, API Nest, worker BullMQ skeleton; shared packages theo architecture; TypeScript strict, lint, prettier, build graph; không dùng package manager khác.
- [ ] F00-04 Compose postgres/redis/storage; healthcheck, volume, .env.example; validate env startup; dev/staging/prod tách biệt; không commit secrets.
- [ ] F00-05 Prisma migration đầu tiên cho nền tảng kỹ thuật; generated client; seed giả có thể chạy lại; không dùng db push production.
- [ ] F00-06 API /api/v1, health live/ready, OpenAPI, error envelope, request ID, log redaction; web gọi health API; worker smoke job có retry giới hạn.
- [ ] F00-07 Design tokens, app shell public/staff/teacher/student/parent, responsive, loading/error/empty states; chưa mở quyền dữ liệu thật.
- [ ] F00-08 CI npm ci → lint/typecheck/test/build/E2E; integration test với PostgreSQL/Redis; secret/dependency scan; README hướng dẫn chạy từ clone sạch.

Gate G0: clone sạch cài được bằng npm ci; compose healthy; migration/seed chạy được; web/API/worker smoke pass; CI pass; ghi version thực tế và kết quả lệnh. Không tuyên bố hoàn thành nếu chưa chạy.

```bash
node --version
npm --version
docker compose version
# sau khi tạo manifests và scripts
npm install
npm run db:generate
docker compose up -d postgres redis storage
npm run db:migrate:dev
npm run db:seed
npm run dev
# terminal khác
npm run lint
npm run typecheck
npm run test
npm run build
npm run test:e2e
```
Bootstrap lần đầu tạo lockfile bằng npm install; các lần tái lập dùng npm ci. Scripts phải tồn tại trước khi gọi; đây là contract chưa chạy thực tế.

## 5. Work packages P1 — vertical slices

### F01 — Identity, organization, security
**Depends:** F00. **Module:** identity, organization, audit. **Route đề xuất:** `/staff/settings; /login`. **Entity:** Branch, User, RoleGrant, Session, AuditEvent.

- [ ] F01-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F01-02 DB/domain: schema, constraint, migration, policy, transaction; CRUD cơ sở; session/revoke; RBAC và scope; MFA quyền cao; audit; consent/retention theo chính sách; backup baseline.
- [ ] F01-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F01-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F01-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Đăng nhập đúng quyền; từ chối cross-branch và session bị khóa; audit không chứa secret; restore thử. **Blocker:** Q07/D05 chặn dùng dữ liệu trẻ thật; D08 pin dependency.

### F02 — Hồ sơ học viên và phụ huynh
**Depends:** F01. **Module:** people, identity. **Route đề xuất:** `/staff/students; /parent; /student`. **Entity:** Student, Guardian, GuardianLink.

- [ ] F02-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F02-02 DB/domain: schema, constraint, migration, policy, transaction; Hồ sơ chung; liên kết xác minh; chuyển hồ sơ con; mã/QR có hạn và thu hồi; chống dò mã.
- [ ] F02-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F02-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F02-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Phụ huynh A không đọc con B; một phụ huynh nhiều con; QR hết hạn bị từ chối. **Blocker:** Q07/D05.

### F03 — CRM tuyển sinh
**Depends:** F02. **Module:** admissions, marketing, customer-care. **Route đề xuất:** `/staff/leads; /staff/trials; /staff/tasks`. **Entity:** Lead, Interaction, Trial.

- [ ] F03-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F03-02 DB/domain: schema, constraint, migration, policy, transaction; Nhập lead/UTM; chống trùng; phân phối; kanban; học thử; nhắc việc; bàn giao CSKH; test đầu vào theo GAP-01 nếu duyệt.
- [ ] F03-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F03-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F03-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Gửi lặp không tạo hồ sơ ngoài ý muốn; phân lead đúng scope; lịch sử chuyển trạng thái; không mất nguồn. **Blocker:** Q09/GAP-06; API kênh ngoài Q08.

### F04 — Website và CMS
**Depends:** F01,F03,F05 (catalog contract). **Module:** cms, marketing. **Route đề xuất:** `/; /programs; /staff/cms`. **Entity:** Page, Media, FormSubmission.

- [ ] F04-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F04-02 DB/domain: schema, constraint, migration, policy, transaction; Trang công khai; menu/footer; draft/publish; SEO; tracking có consent; form vào CRM; chống spam.
- [ ] F04-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F04-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F04-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Nội dung nháp không public; form hợp lệ tạo lead có UTM; responsive; không gửi PII vào tracking. **Blocker:** Q01/Q12, INT-09.

### F05 — Chương trình và kho học liệu
**Depends:** F01. **Module:** academic, learning. **Route đề xuất:** `/staff/curriculum; /staff/resources`. **Entity:** Program, Course, Chapter, LessonVersion.

- [ ] F05-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F05-02 DB/domain: schema, constraint, migration, policy, transaction; Cây chương trình; lộ trình; version; HTML sanitize; media private; quyền sửa; upload kiểm tra.
- [ ] F05-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F05-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F05-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Version đã công bố bất biến; URL hết hạn; XSS bị chặn; giáo viên ngoài phạm vi không đọc. **Blocker:** Q06/D07.

### F06 — Học vụ, lịch và điểm danh
**Depends:** F02,F05. **Module:** academic. **Route đề xuất:** `/staff/classes; /staff/calendar; /teacher/schedule`. **Entity:** Class, Session, Enrollment, Attendance.

- [ ] F06-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F06-02 DB/domain: schema, constraint, migration, policy, transaction; Lịch lặp; xung đột phòng/giáo viên; ghi danh; đổi ca; học bù; bảo lưu/chuyển lớp; điểm danh chung.
- [ ] F06-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F06-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F06-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Không trùng lịch trái phép; một attendance/buổi/học viên; đổi giáo viên thu hồi quyền cũ; hủy buổi không tính công. **Blocker:** Q04; tài khoản giáo viên tối thiểu P1 không kéo HR P2 vào.

### F07 — Học phí và hợp đồng
**Depends:** F02,F03,F06. **Module:** billing. **Route đề xuất:** `/staff/contracts; /staff/receivables`. **Entity:** Contract, Receivable, Payment.

- [ ] F07-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F07-02 DB/domain: schema, constraint, migration, policy, transaction; Bảng giá hiệu lực; ưu đãi; hợp đồng; phiếu thu; công nợ; giao dịch bất biến; điều chỉnh có audit.
- [ ] F07-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F07-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F07-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Thu lặp không nhân đôi; tổng tiền đúng VND; không tự khóa học do nợ; quyền kế toán. **Blocker:** Q04/Q05; thanh toán online vẫn P2/TBD.

### F08 — Giảng dạy tại lớp
**Depends:** F05,F06. **Module:** learning, academic. **Route đề xuất:** `/teacher; /teacher/sessions/:id`. **Entity:** Session, LessonVersion, LearningLog.

- [ ] F08-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F08-02 DB/domain: schema, constraint, migration, policy, transaction; Dashboard giáo viên; trình chiếu; bài đúng tiết; liên kết coding/robotics được duyệt; không tạo điểm danh thứ hai.
- [ ] F08-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F08-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F08-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Giáo viên mở đúng version; ngoài lịch bị từ chối; liên kết ngoài có allowlist. **Blocker:** Q06, INT-08.

### F09 — Bài tập, đánh giá, chứng chỉ
**Depends:** F08. **Module:** learning. **Route đề xuất:** `/student/assignments; /teacher/grading`. **Entity:** Assignment, Submission, Grade, Certificate.

- [ ] F09-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F09-02 DB/domain: schema, constraint, migration, policy, transaction; Ngân hàng câu hỏi; bài tập/kiểm tra; nộp dự án; chấm điểm; nhận xét; chứng chỉ; rubric mẫu nếu duyệt.
- [ ] F09-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F09-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F09-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Nộp đúng ghi danh; quyền chấm; công bố điểm có audit; chứng chỉ đúng điều kiện. **Blocker:** Q10/GAP-08.

### F10 — Cổng phụ huynh và thông báo
**Depends:** F02,F06,F09. **Module:** learning, notifications, customer-care. **Route đề xuất:** `/parent/progress; /staff/notifications`. **Entity:** LearningLog, Notification, DeliveryLog.

- [ ] F10-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F10-02 DB/domain: schema, constraint, migration, policy, transaction; Nhật ký công bố; tiến độ con; lịch nhắc; gửi đa kênh có consent; outbox/retry; tái ký thủ công nếu duyệt.
- [ ] F10-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F10-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F10-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Không lộ dữ liệu con khác; sự kiện lặp không gửi trùng; lỗi provider hiển thị trạng thái thật. **Blocker:** Q07/Q08; SMS/Zalo/email cần hợp đồng.

### F11 — Migration và liên thông
**Depends:** F03,F06,F07,F10. **Module:** integrations, reporting. **Route đề xuất:** `/staff/imports; /staff/integrations`. **Entity:** ExternalId, ImportJob, WebhookInbox.

- [ ] F11-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F11-02 DB/domain: schema, constraint, migration, policy, transaction; Export PSE; mapping; dry-run; lỗi theo dòng; import/export có quyền; liên thông nội bộ; đối soát.
- [ ] F11-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F11-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F11-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Chạy lại không trùng; số hồ sơ/lớp/công nợ khớp; rollback rehearsal; không dùng dữ liệu thật ở dev. **Blocker:** Q02 Critical; INT-01/14.

### F12 — Báo cáo và pilot P1
**Depends:** F07,F10,F11. **Module:** reporting. **Route đề xuất:** `/staff/dashboard; /staff/reports`. **Entity:** Read models.

- [ ] F12-01 BA: đọc từng PRD ID ở backlog mục 10; chốt business rules, screen, permission, test cụ thể.
- [ ] F12-02 DB/domain: schema, constraint, migration, policy, transaction; Dashboard; báo cáo tư vấn/kênh/tài chính/tiến độ theo ID được giao; KPI định nghĩa rõ; UAT/pilot.
- [ ] F12-03 API: DTO, OpenAPI, authorization, audit, pagination/filter khi cần; contract test.
- [ ] F12-04 UI: route trên, form, trạng thái loading/empty/error/no permission, responsive; tích hợp API thật.
- [ ] F12-05 QA: unit, integration, E2E, negative/permission/concurrency phù hợp; demo và cập nhật traceability.

**Gate:** Số liệu khớp nguồn; mẫu số 0 N/A; scope báo cáo; toàn bộ P1 đã duyệt có evidence. **Blocker:** Q11, công thức KPI và scope release.

## 6. P2 và P3 (chỉ bắt đầu sau khi scope được duyệt)
| Package | Nội dung | Phụ thuộc | Gate riêng |
|---|---|---|---|
| F21 | Kho, HR, chấm công, lương, KPI | F06,F07 | Mượn/trả theo tiết; trả thiếu tạo sự cố; không âm tồn; công theo tiết/giờ; khóa kỳ và điều chỉnh có duyệt; công thức 4 bậc xác nhận |
| F22 | CRM mở rộng: automation, CSKH, marketing, thanh toán/đối soát, báo cáo, PWA | F03,F07,F10,F12 | Webhook xác thực/idempotent; không gửi tin ngoài consent; chuyển cơ sở giữ lịch sử; báo cáo đối soát |
| F23 | Website mở rộng: đặt lịch, đăng ký, thanh toán, landing, chat | F04,F22 | Slot không overbook; trạng thái thanh toán từ server; CMS có quyền |
| F24 | LMS mở rộng: offline, hồ sơ năng lực, rubric, gamification, PWA, portal | F09,F10 | Offline không lộ học liệu; điểm/huy hiệu nhất quán; rubric version; kiểm tra quyền |
| F31 | LMS nâng cao: tự học, live, coding, robot, AI, thi, nhiệm vụ | F24 | Sandbox tách API, giới hạn CPU/RAM/time/network; AI human review, không PII trẻ mặc định; thi có quy tắc đã duyệt |
| F32 | CRM/website nâng cao: AI fanpage, khảo sát, cửa hàng, đa ngôn ngữ | F22,F23 | AI có fallback/handoff; consent; giao dịch/đơn hàng đúng chính sách; accessibility |
Mỗi package áp dụng cùng 5 task BA/DB/API/UI/QA như P1; trước khi bắt đầu tách từng ID thành ticket riêng, bổ sung test và dependency. Không gộp cả P2/P3 thành một PR. GAP-02 kho nâng P1 chỉ khi PO phê duyệt; GAP-04 AI tạo đề chưa có mã nguồn riêng, cần change request. Các GAP còn lại theo PRD mục 9.

## 7. Integration track I00 (song song, không tự gán phase)
- [ ] I00-01 INT-01: xin export/API PSE, xác định hệ thống chủ, mapping và đối soát; F11.
- [ ] I00-02 INT-02: chọn cổng thanh toán, sandbox, webhook signature, idempotency, đối soát; Q09 chốt P1/P2.
- [ ] I00-03 INT-03/04/05: xác minh quyền Meta/Zalo/TikTok, mapping lead và consent; F03/F10; nhập tay/import là fallback, không đánh dấu tích hợp Done.
- [ ] I00-04 INT-06/07/08: xác minh AI agent, video meeting, công cụ coding/robotics; allowlist, điều khoản trẻ em; F08/F31/F32.
- [ ] I00-05 INT-09/10: tracking không PII, quyền Google Workspace tối thiểu; F04 và package liên quan.
- [ ] I00-06 INT-11/12/13: hóa đơn/MISA, VoIP, email; sandbox, trạng thái lỗi, đối soát; F07/F10/F22.
- [ ] I00-07 INT-14: một hồ sơ, internal module contracts, outbox khi cần; F11.
Mỗi adapter: contract, credentials riêng môi trường, timeout/retry, dead-letter, redaction, test mock + sandbox, owner, chi phí, approval. Không gọi dịch vụ thật khi chưa có quyền. CRM-17 SMS cần xác định nhà cung cấp riêng nếu chưa có trong danh mục INT.

## 8. Release, migration và quality gates
- G0 bootstrap: như mục 4.
- G1 foundation: F01/F02 pass quyền đối tượng, thu hồi phiên, backup/restore, chính sách trẻ em được duyệt trước dữ liệu thật.
- G2 vertical slices: từng package có API/UI/DB/test; không dùng mock để che thiếu backend. Test E2E-01–09 của PRD theo phase liên quan (E2E-03/04/08 không tự kéo P2 vào P1).
- G3 staging: npm ci, lint, typecheck, unit/integration, OpenAPI compatibility, build, Playwright, security scan; load test theo ngưỡng đã chốt; p95 2s là đề xuất PRD, không phải SLA đã duyệt.
- G4 migration: backup nguồn, dry-run, mapping, kiểm tra lỗi/trùng, đối soát học viên/lớp/công nợ, freeze hoặc delta theo kế hoạch duyệt, rollback rehearsal; không chuyển thật khi Q02 mở.
- G5 pilot một cơ sở (đề xuất): UAT đại diện quản lý/tư vấn/học vụ/giáo viên/kế toán/phụ huynh; hướng dẫn sử dụng, support owner, lỗi Critical/High xử lý hoặc chấp nhận chính thức theo PRD; ký duyệt phạm vi.
- G6 production: immutable image, staging approval, migration job prisma migrate deploy, TLS, secret manager, readiness, alert, backup ngoài máy; rollback image nếu schema tương thích, nếu không forward fix/restore có đánh giá mất dữ liệu. Hypercare theo thời gian PO chốt; mở rộng cơ sở sau pilot đạt.

## 9. Ticket template, quy tắc code và vận hành backlog
Mỗi dòng mục 10 là một backlog item; mã task `DEV-<PRD-ID>` (ví dụ DEV-LMS-02). Trước khi code, phân rã nếu lớn:
```markdown
- ID / PRD ID / package / phase / priority:
- Status: TODO | READY | IN_PROGRESS | BLOCKED | REVIEW | DONE
- Owner / estimate / dependency:
- Business rule và quyết định đã duyệt:
- Screen / API / entity / permission scope:
- Acceptance criteria (Given/When/Then, happy + negative + boundary):
- DB migration / rollback / audit / privacy impact:
- Test IDs / commands / evidence / PR:
```
Ví dụ DEV-LMS-02: giáo viên được phân công mở buổi hôm nay nhận đúng LessonVersion; giáo viên khác nhận 403 hoặc 404 theo contract, không lộ metadata; đổi lịch/giáo viên cập nhật quyền; version cũ không đổi. Test unit policy, integration scope và Playwright. Chỉ READY sau khi Q06 được chốt.

Definition of Ready: nguồn rõ, scope/priority không đổi, dependency sẵn sàng, AC kiểm thử được, không có blocker ảnh hưởng task. Definition of Done: review, CI pass, migration an toàn, test quyền/ngoại lệ, docs và traceability cập nhật, demo/UAT nếu cần; không tự đánh dấu Done khi chưa có evidence. Branch đề xuất `feat/DEV-LMS-02-lesson-session`, PR nhỏ theo slice; không push production, không tự commit nếu chưa được phép. Báo cáo cuối mỗi task: file đổi, lệnh đã chạy, kết quả, blocker, bước tiếp theo.

## 10. Backlog đầy đủ và truy vết
Danh mục trích từ PRD mục 8; giữ nguyên phase/priority; package là phân bổ đề xuất. Tất cả TODO, không phải kết quả triển khai. INT có phase TBD. Các test TC theo PRD cần cụ thể hóa trước khi READY.

| Task | PRD ID | Tên chức năng | Phase | Ưu tiên | Package | Status |
|---|---|---|---|---|---|---|
| DEV-LMS-01 | LMS-01 | Chế độ giảng bài trên lớp (trình chiếu) | P1 | Bắt buộc | F08 | TODO |
| DEV-LMS-02 | LMS-02 | Bài giảng gắn với lớp và lịch dạy | P1 | Bắt buộc | F08 | TODO |
| DEV-LMS-03 | LMS-03 | Học liệu dùng chung nhiều cơ sở | P1 | Bắt buộc | F05 | TODO |
| DEV-LMS-04 | LMS-04 | Dự phòng khi mạng yếu | P2 | Nên có | F24 | TODO |
| DEV-LMS-05 | LMS-05 | Bán khoá học online tự học | P3 | Có thể có | F31 | TODO |
| DEV-LMS-06 | LMS-06 | Đăng ký/đăng nhập | P1 | Bắt buộc | F01 | TODO |
| DEV-LMS-07 | LMS-07 | Tài khoản phụ huynh liên kết con | P1 | Bắt buộc | F02 | TODO |
| DEV-LMS-08 | LMS-08 | Tài khoản học viên không cần email | P1 | Bắt buộc | F02 | TODO |
| DEV-LMS-09 | LMS-09 | Phân quyền | P1 | Bắt buộc | F01 | TODO |
| DEV-LMS-10 | LMS-10 | Hồ sơ năng lực học viên | P2 | Nên có | F24 | TODO |
| DEV-LMS-11 | LMS-11 | Cây chương trình: Chương trình → Khoá → Chương → Bài | P1 | Bắt buộc | F05 | TODO |
| DEV-LMS-12 | LMS-12 | Lộ trình học theo cấp độ & độ tuổi | P1 | Bắt buộc | F05 | TODO |
| DEV-LMS-13 | LMS-13 | Bài học đa định dạng | P1 | Bắt buộc | F05 | TODO |
| DEV-LMS-14 | LMS-14 | Thư viện học liệu dùng chung | P1 | Bắt buộc | F05 | TODO |
| DEV-LMS-15 | LMS-15 | Hướng dẫn lắp ráp LEGO/robot từng bước | P2 | Nên có | F24 | TODO |
| DEV-LMS-16 | LMS-16 | Chế độ ghi danh | P1 | Bắt buộc | F06 | TODO |
| DEV-LMS-17 | LMS-17 | Lớp học trực tuyến tích hợp | P3 | Có thể có | F31 | TODO |
| DEV-LMS-18 | LMS-18 | Lịch học & nhắc lịch | P1 | Bắt buộc | F06 | TODO |
| DEV-LMS-20 | LMS-20 | Điểm danh buổi học | P1 | Bắt buộc | F06 | TODO |
| DEV-LMS-21 | LMS-21 | Nhúng / liên kết phần mềm học coding & robotics bên ngoài | P1 | Bắt buộc | F08 | TODO |
| DEV-LMS-22 | LMS-22 | Trình soạn thảo code (Python/JS) chạy trên trình duyệt | P3 | Có thể có | F31 | TODO |
| DEV-LMS-23 | LMS-23 | Mô phỏng robot / lập trình khối cho robot | P3 | Có thể có | F31 | TODO |
| DEV-LMS-24 | LMS-24 | Trợ lý AI cho học viên | P3 | Có thể có | F31 | TODO |
| DEV-LMS-25 | LMS-25 | Nộp & chấm dự án | P1 | Bắt buộc | F09 | TODO |
| DEV-LMS-26 | LMS-26 | Ngân hàng câu hỏi | P1 | Bắt buộc | F09 | TODO |
| DEV-LMS-27 | LMS-27 | Bài tập & bài kiểm tra | P1 | Bắt buộc | F09 | TODO |
| DEV-LMS-28 | LMS-28 | Rubric chấm dự án | P2 | Nên có | F24 | TODO |
| DEV-LMS-29 | LMS-29 | Sổ điểm & nhận xét | P1 | Bắt buộc | F09 | TODO |
| DEV-LMS-30 | LMS-30 | Cuộc thi trực tuyến | P3 | Có thể có | F31 | TODO |
| DEV-LMS-31 | LMS-31 | Điểm, huy hiệu, cấp độ, bảng xếp hạng | P2 | Nên có | F24 | TODO |
| DEV-LMS-32 | LMS-32 | Nhiệm vụ & chuỗi ngày học | P3 | Có thể có | F31 | TODO |
| DEV-LMS-33 | LMS-33 | Chứng chỉ điện tử | P1 | Bắt buộc | F09 | TODO |
| DEV-LMS-34 | LMS-34 | Tra cứu & xác thực chứng chỉ công khai | P2 | Nên có | F24 | TODO |
| DEV-LMS-35 | LMS-35 | Thông báo & tin nhắn | P1 | Bắt buộc | F10 | TODO |
| DEV-LMS-36 | LMS-36 | Diễn đàn / hỏi đáp theo lớp | P2 | Nên có | F24 | TODO |
| DEV-LMS-37 | LMS-37 | Nhật ký học tập gửi phụ huynh | P1 | Bắt buộc | F10 | TODO |
| DEV-LMS-38 | LMS-38 | Theo dõi tiến độ & kết quả của con | P1 | Bắt buộc | F10 | TODO |
| DEV-LMS-39 | LMS-39 | Xem & thanh toán học phí | P2 | Nên có | F24 | TODO |
| DEV-LMS-40 | LMS-40 | Đăng ký khoá tiếp theo / tái đăng ký | P2 | Nên có | F24 | TODO |
| DEV-LMS-41 | LMS-41 | Bảng điều khiển giáo viên | P1 | Bắt buộc | F08 | TODO |
| DEV-LMS-42 | LMS-42 | Soạn & sao chép giáo án | P2 | Nên có | F24 | TODO |
| DEV-LMS-43 | LMS-43 | Báo cáo tiến độ học tập | P1 | Bắt buộc | F11 | TODO |
| DEV-LMS-44 | LMS-44 | Phát hiện học viên có nguy cơ bỏ học | P3 | Nên có | F31 | TODO |
| DEV-LMS-45 | LMS-45 | Báo cáo chất lượng giáo viên | P2 | Nên có | F24 | TODO |
| DEV-LMS-46 | LMS-46 | Ứng dụng di động / PWA cho học viên & phụ huynh | P2 | Nên có | F24 | TODO |
| DEV-LMS-47 | LMS-47 | An toàn trẻ em | P1 | Bắt buộc | F01 | TODO |
| DEV-LMS-48 | LMS-48 | Tích hợp CRM & Website | P1 | Bắt buộc | F11 | TODO |
| DEV-LMS-49 | LMS-49 | API / Webhook mở | P2 | Nên có | F24 | TODO |
| DEV-LMS-50 | LMS-50 | Sao lưu, bảo mật, tuân thủ NĐ 13/2023 | P1 | Bắt buộc | F01 | TODO |
| DEV-WEB-01 | WEB-01 | Trang chủ | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-02 | WEB-02 | Giới thiệu 8-bit | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-03 | WEB-03 | Danh mục chương trình đào tạo | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-04 | WEB-04 | Trang chi tiết khoá học | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-05 | WEB-05 | Lịch khai giảng | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-06 | WEB-06 | Tin tức / Blog | P1 | Nên có | F04 | TODO |
| DEV-WEB-07 | WEB-07 | Thư viện ảnh / video hoạt động | P1 | Nên có | F04 | TODO |
| DEV-WEB-08 | WEB-08 | Sản phẩm học viên | P2 | Nên có | F23 | TODO |
| DEV-WEB-09 | WEB-09 | Cảm nhận phụ huynh / học viên | P1 | Nên có | F04 | TODO |
| DEV-WEB-10 | WEB-10 | Cuộc thi & sự kiện | P2 | Nên có | F23 | TODO |
| DEV-WEB-11 | WEB-11 | Tuyển dụng | P2 | Có thể có | F23 | TODO |
| DEV-WEB-12 | WEB-12 | Liên hệ & bản đồ | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-13 | WEB-13 | Form đăng ký tư vấn / học thử | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-14 | WEB-14 | Đặt lịch học thử trực tuyến | P2 | Nên có | F23 | TODO |
| DEV-WEB-15 | WEB-15 | Đăng ký khoá học trực tuyến | P2 | Nên có | F23 | TODO |
| DEV-WEB-16 | WEB-16 | Thanh toán học phí online | P2 | Nên có | F23 | TODO |
| DEV-WEB-17 | WEB-17 | Landing page chiến dịch | P2 | Nên có | F23 | TODO |
| DEV-WEB-18 | WEB-18 | Chat widget & chatbot | P2 | Nên có | F23 | TODO |
| DEV-WEB-19 | WEB-19 | Popup / thanh thông báo khuyến mại | P2 | Có thể có | F23 | TODO |
| DEV-WEB-20 | WEB-20 | Bán bộ kit LEGO/robot, sách, quà | P3 | Có thể có | F32 | TODO |
| DEV-WEB-21 | WEB-21 | Chuẩn SEO on-page | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-22 | WEB-22 | Tích hợp tracking | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-23 | WEB-23 | Đăng ký nhận bản tin | P2 | Nên có | F23 | TODO |
| DEV-WEB-24 | WEB-24 | Chia sẻ & liên kết mạng xã hội | P1 | Nên có | F04 | TODO |
| DEV-WEB-25 | WEB-25 | Responsive | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-26 | WEB-26 | Đa ngôn ngữ Việt/Anh | P3 | Có thể có | F32 | TODO |
| DEV-WEB-27 | WEB-27 | Chế độ sáng/tối, truy cập | P3 | Có thể có | F32 | TODO |
| DEV-WEB-28 | WEB-28 | Quản lý trang, bài viết, banner | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-29 | WEB-29 | Thư viện media | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-30 | WEB-30 | Phân quyền quản trị | P1 | Bắt buộc | F01 | TODO |
| DEV-WEB-31 | WEB-31 | Quản lý menu, footer, cấu hình chung | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-32 | WEB-32 | Quản lý form & dữ liệu gửi về | P1 | Bắt buộc | F04 | TODO |
| DEV-WEB-33 | WEB-33 | Bảo mật | P1 | Bắt buộc | F01 | TODO |
| DEV-CRM-01 | CRM-01 | Quản lý đa cơ sở | P1 | Bắt buộc | F01 | TODO |
| DEV-CRM-02 | CRM-02 | Chuyển học viên giữa các cơ sở | P2 | Nên có | F22 | TODO |
| DEV-CRM-03 | CRM-03 | Chuyển dữ liệu từ PSE ONE | P1 | Bắt buộc | F11 | TODO |
| DEV-CRM-04 | CRM-04 | Thu thập lead đa kênh | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-05 | CRM-05 | Phân phối lead tự động | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-06 | CRM-06 | Chống trùng lead | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-07 | CRM-07 | Chấm điểm & phân loại lead | P2 | Nên có | F22 | TODO |
| DEV-CRM-08 | CRM-08 | Theo dõi nguồn & UTM | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-09 | CRM-09 | Pipeline tuyển sinh dạng kanban | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-10 | CRM-10 | Lý do thất bại | P1 | Nên có | F03 | TODO |
| DEV-CRM-11 | CRM-11 | Quản lý lịch học thử | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-12 | CRM-12 | Hồ sơ phụ huynh – học viên | P1 | Bắt buộc | F02 | TODO |
| DEV-CRM-13 | CRM-13 | Lịch sử tương tác 360° | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-14 | CRM-14 | Gắn thẻ & phân nhóm | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-15 | CRM-15 | Quản lý tệp đính kèm | P2 | Nên có | F22 | TODO |
| DEV-CRM-16 | CRM-16 | Tích hợp tổng đài / click-to-call | P2 | Nên có | F22 | TODO |
| DEV-CRM-17 | CRM-17 | Gửi SMS / Zalo ZNS / Email hàng loạt | P1 | Bắt buộc | F10 | TODO |
| DEV-CRM-18 | CRM-18 | Hộp thư hợp nhất | P2 | Nên có | F22 | TODO |
| DEV-CRM-19 | CRM-19 | Tích hợp AI Agent trả lời Fanpage | P3 | Có thể có | F32 | TODO |
| DEV-CRM-20 | CRM-20 | Kịch bản tự động hoá (Workflow) | P2 | Nên có | F22 | TODO |
| DEV-CRM-21 | CRM-21 | Quản lý công việc & nhắc việc | P1 | Bắt buộc | F03 | TODO |
| DEV-CRM-22 | CRM-22 | Quản lý khiếu nại / phản hồi | P2 | Nên có | F22 | TODO |
| DEV-CRM-23 | CRM-23 | Khảo sát hài lòng (CSAT/NPS) | P3 | Có thể có | F32 | TODO |
| DEV-CRM-24 | CRM-24 | Quản lý đăng ký & hợp đồng | P1 | Bắt buộc | F07 | TODO |
| DEV-CRM-25 | CRM-25 | Bảng giá, gói học phí, ưu đãi | P1 | Bắt buộc | F07 | TODO |
| DEV-CRM-26 | CRM-26 | Thu học phí & công nợ | P1 | Bắt buộc | F07 | TODO |
| DEV-CRM-27 | CRM-27 | Xuất hoá đơn điện tử | P2 | Nên có | F22 | TODO |
| DEV-CRM-28 | CRM-28 | Đối soát thanh toán | P2 | Nên có | F22 | TODO |
| DEV-CRM-29 | CRM-29 | Quản lý lớp, lịch, phòng, giáo viên | P1 | Bắt buộc | F06 | TODO |
| DEV-CRM-30 | CRM-30 | Điểm danh & buổi học bù | P1 | Bắt buộc | F06 | TODO |
| DEV-CRM-31 | CRM-31 | Chuyển lớp, bảo lưu, nghỉ học | P1 | Bắt buộc | F06 | TODO |
| DEV-CRM-32 | CRM-32 | Quản lý thiết bị & kit học tập | P2 | Nên có | F21 | TODO |
| DEV-CRM-33 | CRM-33 | Hồ sơ giáo viên & nhân viên | P2 | Nên có | F21 | TODO |
| DEV-CRM-34 | CRM-34 | Chấm công, tính lương, hoa hồng tư vấn | P2 | Nên có | F21 | TODO |
| DEV-CRM-35 | CRM-35 | KPI theo phòng ban | P2 | Nên có | F21 | TODO |
| DEV-CRM-36 | CRM-36 | Quản lý chiến dịch | P2 | Nên có | F22 | TODO |
| DEV-CRM-37 | CRM-37 | Chương trình giới thiệu (referral) | P3 | Có thể có | F32 | TODO |
| DEV-CRM-38 | CRM-38 | Dashboard điều hành | P1 | Bắt buộc | F12 | TODO |
| DEV-CRM-39 | CRM-39 | Báo cáo hiệu suất tư vấn viên | P1 | Bắt buộc | F12 | TODO |
| DEV-CRM-40 | CRM-40 | Báo cáo hiệu quả kênh/chiến dịch | P1 | Bắt buộc | F12 | TODO |
| DEV-CRM-41 | CRM-41 | Báo cáo tài chính | P1 | Bắt buộc | F12 | TODO |
| DEV-CRM-42 | CRM-42 | Xuất báo cáo Excel/PDF, báo cáo định kỳ qua email | P2 | Nên có | F22 | TODO |
| DEV-CRM-43 | CRM-43 | Phân quyền theo vai trò & cơ sở | P1 | Bắt buộc | F01 | TODO |
| DEV-CRM-44 | CRM-44 | Nhật ký hoạt động (audit log) | P1 | Bắt buộc | F01 | TODO |
| DEV-CRM-45 | CRM-45 | Ứng dụng di động / PWA cho nhân viên | P2 | Nên có | F22 | TODO |
| DEV-CRM-46 | CRM-46 | Import/Export dữ liệu & API | P1 | Bắt buộc | F11 | TODO |
| DEV-CRM-47 | CRM-47 | Sao lưu & bảo mật dữ liệu | P1 | Bắt buộc | F01 | TODO |
| DEV-INT-01 | INT-01 | PSE ONE – phần mềm quản lý trung tâm (đang dùng) | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-02 | INT-02 | VNPay / MoMo / ZaloPay / VietQR | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-03 | INT-03 | Facebook Fanpage, Messenger, Lead Ads | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-04 | INT-04 | Zalo OA / ZNS | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-05 | INT-05 | TikTok (kênh Thầy Đức 8-bit) | TBD | Nên có | I00 | TODO |
| DEV-INT-06 | INT-06 | AI Agent trả lời Fanpage (dự kiến, chưa có) | TBD | Có thể có | I00 | TODO |
| DEV-INT-07 | INT-07 | Zoom / Google Meet | TBD | Có thể có | I00 | TODO |
| DEV-INT-08 | INT-08 | Phần mềm học coding & robotics bên ngoài | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-09 | INT-09 | Google Analytics 4, Tag Manager, Meta Pixel | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-10 | INT-10 | Google Workspace (Calendar, Sheets, Drive) | TBD | Nên có | I00 | TODO |
| DEV-INT-11 | INT-11 | Hoá đơn điện tử (VNPT/Viettel/MISA...) | TBD | Nên có | I00 | TODO |
| DEV-INT-12 | INT-12 | Tổng đài/VoIP (nếu dùng) | TBD | Có thể có | I00 | TODO |
| DEV-INT-13 | INT-13 | Dịch vụ gửi email (SendGrid/Amazon SES...) | TBD | Bắt buộc | I00 | TODO |
| DEV-INT-14 | INT-14 | CRM ⇄ LMS ⇄ Website | TBD | Bắt buộc | I00 | TODO |

**Kiểm tra số lượng:** P1: 76, P2: 39, P3: 14, TBD: 14. Tổng 143 mã duy nhất.

## 11. Decision gates và rủi ro
| Quyết định nguồn | Chặn | Có thể làm trước |
|---|---|---|
| Q01/Q12, D01 | Branding và nội dung public chính thức | App shell, nội dung giả có nhãn |
| Q02/D03 | Migration production, tích hợp PSE/MISA | Adapter contract, dry-run giả |
| Q03/Q09/D02 | Đổi phase kho, thanh toán, test đầu vào, rubric, AI | Giữ baseline, thiết kế interface |
| Q04/Q05/D04 | Ghi danh, học bù, bảo lưu, hoàn phí, lương/KPI | Model nháp và test policy sau duyệt |
| Q06/Q10/D07 | Quyền học liệu, offline, chứng chỉ, rubric | Private storage, versioning |
| Q07/D05 | Dữ liệu trẻ thật, QR, consent, retention | Synthetic data, deny-by-default |
| Q08 | Provider production | Mock contract có nhãn |
| Q11/D06 | SLA, load, hosting, RPO/RTO, ngân sách | Local/staging và đo thử |
| Q13 | LMS-19 có thiếu không | Không tự tạo mã |
| D08/D09 | Version/license; AI sandbox/provider | Compatibility spike; AI P3 chưa bật |
PO/BA xác nhận nghiệp vụ; tech lead duyệt ADR; QA giữ evidence; IT/ops duyệt release; pháp lý rà soát dữ liệu trẻ em và quy định hiện hành. Các vai trò là đề xuất, chưa gán người cụ thể.

## 12. Prompt bắt đầu cho Claude Code
```text
Đọc toàn bộ docs/PRD_FutureTech_v1.0.md, docs/PROJECT_ARCHITECTURE_FutureTech.md và docs/IMPLEMENTATION_PLAN_FutureTech.md. Kiểm tra repo hiện tại trước khi sửa. Chỉ thực hiện F00-01 đến F00-08 theo thứ tự, không triển khai nghiệp vụ P1/P2/P3 trong lượt này. Nếu repo đã có code, đối chiếu và giữ phần hợp lệ. Dùng npm Workspaces + Turborepo, một package-lock.json root; chọn phiên bản stable tương thích và ghi ADR. Không dùng dữ liệu thật, không commit secret, không chạy destructive command. Trước mỗi task nêu file dự kiến và acceptance criteria; sau task chạy kiểm tra thực tế và ghi evidence. Nếu thiếu Docker hoặc quyền cài đặt, báo blocker, không giả lập kết quả pass. Tạo AGENTS.md/CLAUDE.md, README, .env.example và cập nhật backlog status. Dừng tại G0, báo kết quả từng task và chờ tôi duyệt F01.
```
Sau G0: yêu cầu Claude Code thực hiện một package hoặc một DEV-ID đã READY; đọc lại PRD và architecture, cập nhật status/evidence, dừng ở gate. Không tự triển khai toàn bộ roadmap trong một lượt.

## 13. Review status
Plan đã đối chiếu 143 mã nguồn; chưa chạy code, chưa xác minh provider, chưa ước lượng nhân sự/thời gian, chưa phê duyệt nghiệp vụ. Phân bổ package, routes, thứ tự, CLAUDE.md và pilot là đề xuất kỹ thuật; không thay đổi PRD. Có thể bắt đầu F00 bằng dữ liệu giả ngay, nhưng chưa đủ điều kiện production.
