# Handover

## Hoàn tất test P1 (2026-12-17)

- File mới: `packages/backend-core/src/vn-day{,.spec}.ts`, `integrations/application/webhook-delivery.spec.ts`; web: `features/crm/crm-p1.test.tsx`, `features/integrations/developer.test.tsx`, `features/site/{form-data,public-pages}.test.tsx`, `features/cms/media-library.test.tsx`, `features/assessment/lms-p1.test.tsx`.
- File sửa: `billing/application/growth.ts`, `billing/domain/money.ts` (re-export `vnToday`), `cms/application/{public,publishing,showcase}.ts`, `operations/application/tickets.ts`, `people/application/consents.ts`, `integrations/application/developer{,.spec}.ts`; test `apps/api/test/{assessment,billing,people}.int-spec.ts`, `apps/web/src/features/integrations/integrations.test.tsx`; tài liệu.
- Lệnh đã chạy: `vitest` từng file, `npm run format:check|lint|typecheck|test|build`, `npm run test:integration` hai lần trên DB tạm `futuretech_vnday`, `futuretech_vnday2`; `db:migrate:deploy`, `db:seed`, `npx playwright test` trên DB tạm `futuretech_e2e_vnday` với `TZ=UTC E2E_WEB_PORT=3005`. Các DB tạm đã xóa.
- Kết quả thật: tất cả đạt (xem PROJECT_STATUS). Lần đầu chạy riêng `cms.int-spec` trên DB dùng chung `futuretech_test` đỏ 1 test ("lists only published posts") vì bài hẹn giờ từ lần chạy cũ đã tới giờ đăng; trên DB sạch đạt. Nên chạy integration trên DB tạm hoặc dọn `futuretech_test`.
- E2E: `.env` dev đặt `APP_ORIGIN=http://localhost:3005`, kho lưu trữ nhận origin này, nên chạy E2E với `E2E_WEB_PORT=3005` khi cổng 3000 bận (cổng 3000 vẫn do một tiến trình Node khác giữ, không tắt).
- Mẹo test: jsdom không đưa tệp gán qua `fireEvent.change` vào `FormData`; xem `media-library.test.tsx` cho cách thay `FormData` và nộp form trực tiếp.
- Blocker: UAT cần người thử; Q02, Q07, Q08, Q09 chờ PO/bên ngoài; review bảo mật độc lập.
- Task tiếp theo: UAT; P1 PARTIAL không phụ thuộc bên ngoài (CRM-09, CRM-25, CRM-30, LMS-12, LMS-16, WEB-21); commit khi được phép.

## Kiểm chứng P1 (2026-12-17)

- File mới: `apps/api/test/crm-p1.int-spec.ts` (CRM-05, 11, 14, 46, WEB-32), `apps/api/test/website-p1.int-spec.ts` (WEB-01, 04, 06, 07, 09, 28, 29), `tests/e2e/website-pages.spec.ts` (trang công khai P1).
- File sửa: thêm test vào `apps/api/test/{assessment,billing,notifications,reports,teaching}.int-spec.ts`; `playwright.config.ts` đọc `E2E_WEB_PORT` (mặc định 3000), `tests/e2e/{assessment,crm}.spec.ts` bỏ origin gắn cứng; sửa lỗi `packages/backend-core/src/reporting/application/business-reports.ts` (lọc chiến dịch theo ngày).
- Lệnh đã chạy: integration từng spec trên DB `futuretech_test`; `npm run test:integration` trên DB tạm `futuretech_p1v`; `db:migrate:deploy`, `db:seed`, `npx playwright test` trên DB tạm `futuretech_e2e_p1v` với `TZ=UTC E2E_WEB_PORT=3100`; format:check, lint, typecheck, test, build. DB tạm đã xóa sau khi chạy.
- Kết quả thật: integration api 345/345; E2E 34 passed, 2 skipped, 2 failed (`curriculum.spec`, CORS kho lưu trữ theo `APP_ORIGIN` trong `compose.yaml`); cổng tĩnh, unit, build đạt.
- Chạy E2E khi cổng 3000 bận: `E2E_WEB_PORT=3100 npx playwright test` (API vẫn ở 3001). Tải tệp từ trình duyệt chỉ chạy khi kho lưu trữ nhận origin đó.
- Blocker: cổng 3000 bị một ứng dụng Node khác giữ (không phải dự án này, không tắt). UAT chưa thử.
- Task tiếp theo: component test/E2E cho 14 màn P1 còn UNVERIFIED; `curriculum.spec` trên cổng 3000; sửa "hôm nay" theo giờ Việt Nam; commit khi được phép.

## Quyết định thay PO, D-065 (2026-12-17)

- PO giao: "tự làm hết, không cần hỏi lại". Quyết định ở D-065; `BLOCKERS_AND_DECISIONS.md` có ghi chú đầu trang.
- File mới: `billing/domain/refund{,.spec}.ts`, `reporting/domain/attribution{,.spec}.ts`, `people/application/consents.ts`, `operations/application/retention.ts`, `web/src/features/students/consent-card{,.test}.tsx`, migration `20261224000000_po_delegated_policies`.
- File sửa chính: `academic/application/{sessions,enrollments}.ts`, `crm/application/enroll.ts`, `reporting/application/business-reports.ts`, `billing/application/payments.ts`, `cms/application/showcase.ts`, `identity/domain/access.ts`, `env.ts`, `schema.prisma`, controller billing/portal/showcase/students, `worker/src/main.ts`, `.env.example` (`APPLICATION_RETENTION_DAYS`), UI session-lifecycle, receivables-panel, showcase-panel, parent-view, trang hồ sơ học viên, `tests/e2e/crm.spec.ts` (chờ trang việc trước khi kiểm).
- API mới: `GET/PUT /students/:id/consents[/public-media]`, `GET/PUT /me/children/:id/consents[/public-media]`, `GET /cms/consented-students?q=`, `GET /receivables/:id/refund-quote`. `POST /cms/media` nhận `studentIds`.
- Lệnh đã chạy: `db:generate`, `format:check`, `lint`, `typecheck`, `tsc -p tests/tsconfig.json`, `test`, `build`, integration api/database/worker trên DB tạm `futuretech_d065` (đã xóa), `prisma migrate diff`, `db:migrate:deploy` trên DB dev, Playwright với config tạm cổng 3100 (đã xóa).
- Kết quả thật: tất cả cổng tĩnh và unit đạt; integration api 314/314; E2E xem PROJECT_STATUS (curriculum tải tệp chưa kiểm được ở cổng 3100).
- Không đụng: thay đổi .xlsx chưa commit của phiên khác.
- Blocker: Q07 cần luật sư rà soát trước dữ liệu thật; lương/hoa hồng (B11) cần bảng lương thật; mục C vẫn chờ tài khoản bên ngoài.
- Task tiếp theo: E2E trên cổng 3000 (khi tiến trình đang giữ cổng được tắt) gồm curriculum; thử tay thẻ đồng ý, gắn trẻ vào ảnh, gợi ý hoàn phí, nút "Hoàn thành buổi đã qua"; PO xem lại D-065; commit khi được phép.

## Việc không phụ thuộc ai (2026-12-17)

- File đổi: `packages/backend-core/src/integrations/application/xlsx{,.spec}.ts`, tài liệu.
- Lệnh: `npm audit`, `turbo run typecheck lint --filter=@futuretech/backend-core`, `vitest run` (backend-core), `prettier --check`.
- Kết quả: typecheck, lint đạt; unit backend-core 235/235; prettier đạt. Không chạy integration, E2E.
- Chưa commit.
- Blocker: CSP script, dịch cổng, `npm audit` cần duyệt (D-064); UAT cần người thử.
- Task tiếp theo: commit khi được phép; chạy `UAT_CHECKLIST.md`.

## Xử lý việc tồn (2026-12-17)

- File đổi: `integrations/application/developer{,.spec}.ts`, `web/src/lib/api-client{.ts,.test.tsx}`, 14 màn có ô chọn cơ sở/lớp, `package.json`, `package-lock.json`, `infra/scripts/restore-check.sh`, tài liệu.
- Lệnh: `npm install`, `npm update unzipper uuid`, `npm run typecheck|lint|test|format:check|build`, `test:integration`, `playwright test`, `backup.sh`, `restore-check.sh`, `npm run infra:up`.
- Kết quả: lint, typecheck, format:check, build exit 0; unit: backend-core 233, web 117, api 7, ui 3; integration (DB tạm): api 306/306, database và worker đạt; E2E (DB tạm, TZ=UTC, cổng 3100/3101 vì 3000 đang bị tiến trình khác giữ): 34 passed, 2 skipped; `identity.spec` desktop trên DB dev đạt. Sao lưu mã hóa + `restore-check.sh` trên DB dev: đạt; sai mật khẩu: exit 1.
- Hành vi mới: webhook gửi sự kiện trễ thêm khoảng 60 giây.
- Máy local: 3 container futuretech đã được bật lại và đang chạy.
- Blocker: UAT cần người thử; phần còn lại chờ PO/bên ngoài (`BLOCKERS_AND_DECISIONS.md`).
- Task tiếp theo: chạy `UAT_CHECKLIST.md`.

## Bắt đầu nghiệm thu (2026-12-17)

- Cổng tự động: lint, typecheck, format:check, build exit 0; unit: backend-core 223, web 116, api 7, ui 3; integration (DB tạm): api 306/306, database và worker đạt; E2E (DB tạm, TZ=UTC): 34 passed, 2 skipped. `npm audit`: 25 lỗ hổng (2 high, 23 moderate), chưa sửa. Lần E2E đầu đỏ 22 test vì hai server cũ giữ cổng 3000/3001; đã tắt (được người dùng đồng ý) và chạy lại đạt.
- File đổi: `UAT_CHECKLIST.md` (mới), tài liệu trạng thái. Không đổi mã.
- Blocker: chưa ai thử UAT; security review API mới chưa làm.
- Task tiếp theo: người thử chạy checklist, security review.

## Kiểm E2E đợt 18 (2026-12-17)

- E2E trên DB tạm (TZ=UTC): 34 passed, 2 skipped. Chạy trên cổng 3100/3101 vì 3000/3001 bị server cũ giữ; `localhost:3000` trong spec và CORS storage được sửa tạm, đã hoàn lại.
- Spec tạm thử 7 mã đợt 18 trên trình duyệt desktop: đạt (đã xóa). Không thử mobile, popup kiểu rời trang, nhập thật .xlsx.
- Lỗi đã sửa: nút lưu mẫu chứng chỉ trùng tên với nút `Lưu` (làm 4 spec đỏ), đổi thành `Cập nhật mẫu chứng chỉ`; `/certificates` vi phạm accessibility (`dl role=status`).
- Server cũ cổng 3000/3001 (mở 14:55) đang phục vụ bản build đã bị ghi đè: cần khởi động lại.
- Task tiếp theo: security review API mới, commit bản sửa.

## Đợt 18 (2026-12-17)

- Mã: LMS-08, LMS-15, LMS-29, LMS-33, WEB-15, WEB-19, CRM-46. Migration `20261223000000_scores_parts_popup`.
- File mới: `cms/application/certificate-template.ts`, `certificate-template-card.tsx`, `page-popup.test.tsx`, `xlsx.spec.ts`.
- Đã chạy: `db:generate`, `typecheck` 10/10, `lint` 10/10, `test` (backend-core 223, web 116, ui 3), `build` 6/6, `format:check` đạt; integration trên DB tạm: database 29, worker 2, api 303/305 rồi chạy lại `assessment` và `cms` đạt sau khi sửa test; `prisma migrate diff` rỗng. Migration mới đã áp vào DB dev. Không chạy E2E, chưa thử trên trình duyệt.
- Cần security review: `POST classes/:classId/students/:studentId/sign-in-code` (giáo viên lấy được mã đăng nhập của học viên lớp mình), `POST imports/xlsx`.
- Task tiếp theo: E2E, thử giao diện, security review, commit đợt 16–18.

## Chấm lại 143 mã (2026-12-17)

- File đổi: `PROJECT_PROGRESS_REPORT.md`, `PROJECT_STATUS.md`, `HANDOVER.md`, `CHANGELOG.md`. Không đổi mã.
- DONE 26/143 (không đổi); UNVERIFIED 55; PARTIAL 44; TODO 11; BLOCKED 7. DONE + UNVERIFIED 81/143 = 56,6% (P1 51/76 = 67,1%).
- Lệnh: script sinh báo cáo (kiểm đủ 143 mã, mỗi mã một trạng thái), `prettier --write` trên báo cáo. Không chạy test, lint, typecheck, build.
- Blocker: phần PO/bên ngoài trong `BLOCKERS_AND_DECISIONS.md`; đợt 16–17 chưa commit.
- Task tiếp theo: commit đợt 16–17, security review API tệp và API mở.

## Đợt 17 (2026-12-17)

- File chính: `operations/application/attachments.ts`, `notifications/application/push.ts`, `integrations/application/{captcha,xlsx}.ts`, `assessment/application/certificates.ts`, `record-files.tsx`, migration `20261222000000_pending_items`.
- Thư viện mới (người dùng duyệt): `exceljs`, `web-push`, `qrcode`. `npm audit` báo 8 lỗ hổng (6 vừa, 2 cao), chưa xem.
- Đã chạy: `db:generate`, `test`, `lint`, `build`, `test:integration` (DB tạm, đã xóa). Migration chưa áp vào DB dev.
- Cấu hình mới trong `.env.example`: `VAPID_*`, `RECAPTCHA_*`.
- Chưa làm: thêm bước pipeline mới (enum), combo, ký số, bảo lưu riêng (đang dùng trạng thái HOLD), lương, KPI, giỏ hàng, chatbot, SCORM, OAuth/OTP, nhập PSE ONE, sao lưu ngoài máy, mã hóa dữ liệu trẻ.
- Sau đó (cùng ngày): đã áp migration vào DB dev. E2E desktop 17/18; `identity.spec` lỗi vì ô chọn cơ sở chỉ tải 100 mục (DB dev có hơn 165). Spec tạm thử tính năng mới trên trình duyệt đạt (đã xóa sau khi chạy); push, reCAPTCHA chưa bật khóa.
- Task tiếp theo: security review API tệp, sửa giới hạn 100 cơ sở, cấp khóa thật.

## Phiên 2026-12-17 (đợt 16): các mục làm dở (chưa commit)

**Cảnh báo:** trong lúc làm, một phiên khác sửa cùng working tree (push, captcha, xlsx, migration `20261222000000_pending_items`, `package-lock.json`…). Tách hai phần trước khi commit.

**File mới của đợt này:** `billing/application/transfer.ts`, `learning/domain/results{,.spec}.ts`, `integrations/application/{sheet.ts,sheet.spec.ts,developer.spec.ts}`, `app/(site)/competitions/`, `web/src/lib/error-messages.ts`, `ui/src/contrast.test.ts`, `api/test/competitions.int-spec.ts`, migration `20261221000000_results_trial_teacher`.

**Lệnh và kết quả:** build đạt; `db:migrate:deploy` đạt trên DB mới `futuretech_b16` (test dùng `futuretech_b16_test`); `lint` 10/10; `test` đạt; `test:integration` mặc định 39 lỗi, phần lớn do quá 5 giây; chạy lại `--testTimeout=60000` đạt 301/303. `hardening.int-spec` (khóa đăng nhập, giới hạn tần suất) đạt ở lần chạy đầu, lỗi ở các lần sau; nghi do phiên kia dùng chung Redis, chưa chứng minh. `typecheck` từng lỗi ở `contrast.test.ts`, đã sửa và chạy lại `ui` đạt.

**Task tiếp theo:** chạy lại `hardening.int-spec` khi không có phiên nào khác chạy test; E2E; kiểm tra giao diện.

## Đợt 15 (2026-12-17, UNVERIFIED)

- WEB-24: trang liên hệ có nút xem video TikTok (lấy tên tài khoản từ link trong cài đặt site, chỉ tải khi bấm).
- WEB-21: Open Graph mặc định cho các trang chưa khai báo riêng.
- File đổi: `apps/web/src/features/site/facebook-feed.tsx`, `apps/web/src/app/(site)/contact/page.tsx`, `apps/web/src/app/layout.tsx`, tài liệu.
- Đã chạy: `prettier --write`, `typecheck` (10/10). Không chạy test, lint, build, ứng dụng (theo yêu cầu).
- Blocker: phần còn lại chờ PO/bên ngoài (`BLOCKERS_AND_DECISIONS.md`), thêm thư viện hoặc duyệt chính sách.
- Task tiếp theo: `npm run db:migrate:deploy`, lint, test, build, mở trang liên hệ kiểm khung TikTok.

## Đợt 14 (2026-12-17, UNVERIFIED)

- CRM-45: số điện thoại lead, phụ huynh, ứng viên bấm gọi được (`tel:`).
- CRM-47, LMS-50, WEB-33: `backup.sh` mã hóa AES-256 (`BACKUP_PASSPHRASE`), xóa bản cũ (`BACKUP_KEEP_DAYS`); `restore-check.sh` đọc file `.enc`; README có dòng cron. Còn thiếu: bản sao ngoài máy (D06).
- Không chạy test, lint, typecheck, build theo yêu cầu; chỉ `prettier --write` và `bash -n`. Chưa chạy thử sao lưu.
- Phần còn lại chờ PO/bên ngoài (`BLOCKERS_AND_DECISIONS.md`), thêm thư viện hoặc duyệt chính sách.
- Task tiếp theo: `npm run db:migrate:deploy`, lint, test, build; chạy `backup.sh` rồi `restore-check.sh` có mật khẩu.

## Đợt 13 (2026-12-17, UNVERIFIED)

- WEB-17: A/B test. Đăng trang `lp-x-b` cạnh `lp-x` thì khách vào `lp-x` được chia hai bản; lead ghi bản đã xem ở `utmContent` (xem ở chi tiết lead, CSV). Chỉ đếm lead, không đếm lượt xem.
- WEB-03: mỗi mảng đào tạo có địa chỉ, tiêu đề riêng (`/programs?program=…`) và liên kết trên trang khóa học.
- Đã chạy: `prettier --write`, `typecheck` (10/10). Không chạy test, lint, build, ứng dụng.
- Việc còn lại chờ PO/bên ngoài (`BLOCKERS_AND_DECISIONS.md`) hoặc cần thêm thư viện.
- Task tiếp theo: `npm run db:migrate:deploy`, lint, test, build, mở website kiểm.

## Đợt 12 (2026-12-17, UNVERIFIED)

- WEB-21: canonical cho trang chủ, tin tức, khóa học, lịch khai giảng, liên hệ, `/c/*`.
- WEB-07: khối nội dung có link video TikTok thì nhúng trình phát.
- WEB-18 (PARTIAL): nút nổi "Chat qua Messenger/Zalo" khi site đã cấu hình link. Chưa có chatbot.
- WEB-27: nút đổi cỡ chữ (100%/125%). Chưa rà soát tương phản.
- Đã chạy: `prettier --write`, `typecheck` (10/10). Không chạy test, lint, build, ứng dụng.
- `PROJECT_PROGRESS_REPORT.md` đã cũ: nhiều mục "còn thiếu" đã có mã từ đợt 10–11 trở đi; chưa chấm lại.
- Còn lại chủ yếu chờ PO/bên ngoài (`BLOCKERS_AND_DECISIONS.md`). Làm được nhưng chưa làm: WEB-17 (A/B test).
- Task tiếp theo: `npm run db:migrate:deploy`, lint, test, build, mở website kiểm.

## Đợt 11 (2026-12-17, UNVERIFIED)

- WEB-26 (PARTIAL): website công khai có nút chuyển Việt/Anh. Nội dung tiếng Anh của trang `<slug>` là trang CMS `en-<slug>` (loại Trang) đã đăng; khối nội dung tiếng Anh đặt ô trang `/en…`. Chưa dịch: cổng nhân viên, giáo viên, phụ huynh, học viên, trang đăng nhập, thông báo lỗi từ API, tên chương trình.
- WEB-29, WEB-07: thư mục cho thư viện media; trang hình ảnh chia album theo thư mục.
- LMS-43: báo cáo tiến độ có giờ học (tổng thời lượng theo lịch của buổi có mặt).
- Migration mới `20261220000000_media_folder` (chưa áp dụng vào DB nào).
- Đã chạy: `db:generate`, `prettier --write`, `typecheck` (10/10). Không chạy test, lint, build, ứng dụng.
- Task tiếp theo: `npm run db:migrate:deploy`, lint, test, build, mở website kiểm hai ngôn ngữ.

## Đợt 10 (2026-12-17, UNVERIFIED)

- Đã viết: WEB-04 (lộ trình theo tiên quyết; giáo viên, FAQ theo trang khóa), WEB-15 (trường, lớp của con), WEB-19 (popup theo trang), CRM-15 (tệp của học viên, hợp đồng, phiếu thu, nhân viên), CRM-20 (nhắc sau học thử, mời tái đăng ký), CRM-32 (kiểm kê, bảo trì), CRM-33 (hợp đồng, chứng chỉ, lịch dạy), CRM-39 (doanh thu theo tư vấn viên), LMS-15 (xem ảnh bài học theo từng bước), LMS-44 (điểm thấp, bỏ bài), LMS-45 (điểm hài lòng theo giáo viên).
- Migration mới `20261219000000_remaining_features` (viết tay, chưa áp dụng vào DB nào).
- Đã chạy: `db:generate`, `typecheck` (10/10), `lint` (10/10), `prettier --check`, `build` (6/6): đạt.
- Chưa chạy (người dùng yêu cầu không test): unit, integration, E2E, áp dụng migration, mở ứng dụng. Chưa security review API tệp mới `record-files`, `record-file`.
- Chưa làm: WEB-26 (đa ngôn ngữ). Phần chờ bên ngoài/PO giữ nguyên trong `BLOCKERS_AND_DECISIONS.md`.
- Trạng thái: UNVERIFIED.
- Task tiếp theo: `npm run db:migrate:deploy`, kiểm `prisma migrate diff`, viết test cho đợt 10, security review.

## Kiểm lại tiến độ 2026-12-17 (commit `2c112af`)

- DONE 26/143 = 18,2% (P1 26/76 = 34,2%); DONE + UNVERIFIED 49/143 = 34,3% (P1 39/76 = 51,3%); đã có mã 120/143 = 83,9%.
- `lint`, `format:check`, `typecheck`, unit, `build`: exit 0. Integration, E2E không chạy lại.
- DB dev còn 18/35 migration chưa áp dụng. Chưa UAT, chưa security review. Chưa Production Ready.

**File đổi:** `PROJECT_PROGRESS_REPORT.md`, `PROJECT_STATUS.md`, `HANDOVER.md`, `CHANGELOG.md`. Không sửa mã, không commit.
**Lệnh đã chạy:** `npm run lint|format:check|typecheck|test|build`, `prisma migrate status`.
**Task tiếp theo:** mục 10 của báo cáo.

## Kiểm thử đợt 9 (2026-12-17, người dùng cho phép)

- `lint`, `format:check`, `typecheck`, `build`: exit 0.
- Unit: 7/7 task pass. Integration (DB mới): database 29, api 300, worker 2. E2E (DB mới, TZ=UTC): 34 passed, 2 skipped; lần chạy trước đó `identity` chập chờn một lần.
- Sửa: chương trình chọn sẵn không vào form tư vấn; `.ics` không escape `\`; test theo hộp thư nhân viên và ô đồng ý thứ hai ở chân trang.
- Chưa có test riêng cho chức năng mới; chưa security review, chưa UAT. Các câu "chưa chạy test/lint" ở dưới là trạng thái trước mục này.

## Kiểm biên dịch đợt 9 (2026-12-17, người dùng cho phép)

- DB mới `futuretech_w9`: `db:migrate:deploy` áp dụng sạch toàn bộ migration; `prisma migrate diff` so với schema: rỗng.
- `turbo run typecheck`: 10/10 task exit 0. `npm run build`: 6/6 task exit 0.
- Lỗi đã sửa: sai đường dẫn import ở 4 trang `staff/{campaigns,equipment,forum,tickets}`.
- Chưa chạy: test, lint, `tsc -p tests/tsconfig.json`, ứng dụng. Trạng thái requirement giữ nguyên.
- Các câu "chưa typecheck, build" và "migration chưa áp dụng" ở phần dưới là trạng thái trước mục này (DB dev `futuretech` vẫn chưa áp dụng).

## Phiên 2026-12-17: cập nhật báo cáo tiến độ (chỉ tài liệu)

**File đổi:** `PROJECT_PROGRESS_REPORT.md`, `PROJECT_STATUS.md`, `HANDOVER.md`, `CHANGELOG.md`.
**Kết quả:** DONE 26, UNVERIFIED 18, PARTIAL 75, TODO 17, BLOCKED 7. Bảng module và lớp kỹ thuật bỏ, chưa chấm lại.
**Lệnh đã chạy:** script Python tạm tính bảng, `prettier --write` báo cáo. Không chạy test, lint, typecheck, build.
**Task tiếp theo:** mục 10 của báo cáo.

## Phiên 2026-12-17 (đợt 8): tự động, không kiểm thử (chưa commit, UNVERIFIED)

**Đã viết:** bảng "Đợt 8" trong `AUTONOMOUS_TASK_QUEUE.md`. File mới: `crm/application/trial-slots.ts`, `web/features/crm/trial-slots.tsx`, `web/features/site/facebook-feed.tsx`. Migration mới `20261217170000_block_kinds`, `…180000_nps`, `…190000_trial_slots`, `…200000_assignment_chapter`, `…210000_stage_labels_rubric_version` (viết tay, chưa áp dụng; tổng 13 migration chờ). Thêm `crm/application/stage-labels.ts`, `web/features/crm/stage-labels.tsx`, API `GET/PUT lead-stage-labels`.

**API mới:** `GET public/trial-slots`, `GET/POST/PUT trial-slots` (`leads:assign`), `GET courses/:id/chapter-options`.

**Lệnh đã chạy:** chỉ `prettier --write`. Không generate, typecheck, lint, build, test.

**Rủi ro:** fixture test web/integration thiếu trường mới (`chapterId`, `chapters`, `nps`, `recommend`) sẽ đỏ. `ALTER TYPE … ADD VALUE` cần PostgreSQL 12+.

**Task tiếp theo:** khi được phép: `npm run db:migrate:deploy` trên DB mới, sinh Prisma client, `typecheck`, `build`, test. Nếu chưa: mục "PARTIAL còn làm được" và WEB-26 trong hàng đợi.

## Phiên 2026-12-17 (đợt 5–7): làm TODO trong hàng đợi, không kiểm thử (chưa commit, UNVERIFIED)

**Đã viết:** bảng "Đợt 5–7" trong `AUTONOMOUS_TASK_QUEUE.md`. Migration mới `20261217130000_growth`, `…140000_learning_extras`, `…150000_ordering_question`, `…160000_publishing` (SQL viết tay, chưa áp dụng; tổng 8 migration chờ).

**Đổi hành vi:** `/api/v1/open/*` bỏ kiểm tra Origin (xác thực bằng `x-api-key`); worker nay còn giao việc tự động, gửi webhook, đăng trang theo lịch; chuyển cơ sở ghi `student_transfers`.

**Lệnh đã chạy:** chỉ `prettier --write` (mọi tệp parse được). Không generate, typecheck, lint, build, test.

**Task tiếp theo:** `db:migrate:deploy` trên DB mới, `typecheck`, `build`, sửa lỗi; rà soát bảo mật webhook và API mở trước khi bật.

## Phiên 2026-12-17 (đợt 4): chạy tự động, không kiểm thử (chưa commit, UNVERIFIED)

**Đã viết:** danh sách mã ở `AUTONOMOUS_TASK_QUEUE.md`. Module mới: `backend-core/src/{operations,family}`, `cms/application/showcase.ts`, `notifications/application/reminders.ts`, `curriculum/application/copy.ts`, `reporting/application/quality.ts`; controller `showcase`, `operations`, `family`; web `features/{operations,family}`, trang `/c/[section]`, `/certificates`, `/staff/{tickets,campaigns,equipment,forum,workforce,cms/showcase}`.

**Database:** 4 migration mới `20261217090000_showcase`, `…100000_operations`, `…110000_family`, `…120000_reminders`. SQL viết tay, **chưa áp dụng**, chưa đối chiếu bằng `prisma migrate diff`.

**Đổi hành vi:** 4 quyền mới (`support:work`, `campaigns:manage`, `inventory:manage`, `hr:manage`); worker nay cần `DATABASE_URL`; `costPerLead`/`cac` có số khi có chiến dịch; loại thông báo `REMINDER`.

**Lệnh đã chạy:** chỉ `prettier --write`. Không generate, typecheck, lint, build, test.

**Việc đầu tiên phiên sau:** `npm run db:migrate:deploy` trên DB mới, `npm run typecheck`, `npm run build`, sửa lỗi; rồi test. Test cũ có thể đỏ (quyền, env worker, giao diện đổi).

**Task tiếp theo:** mục "TODO còn làm được" trong `AUTONOMOUS_TASK_QUEUE.md`.

Phiên mới nhất: 2026-12-17.

## Phiên 2026-12-17 (đợt 4): kiểm thử C1, H1–H5

2026-12-17, local: lint, typecheck, format:check, build exit 0; unit: backend-core 208, web 114, api 7, ui 3; integration: database 29, api 300, worker 2 (DB mới `futuretech_c1h5`); E2E 34 passed, 2 skipped (DB mới `futuretech_e2e_c1h5`, TZ=UTC). Lần đỏ đã gặp: integration `teaching` timeout 5000 ms ở `beforeAll` (chạy riêng và chạy lại đều xanh); E2E `assessment` một lần chậm ở bước lưu gói học phí (chạy lại 34/34). Chưa viết test riêng cho API mới (thêm buổi, buổi vắng, buổi học bù, gợi ý hồ sơ, tình trạng ghi danh); chưa UAT.

Sửa test cũ lệch mã: `academic.test.tsx`, `billing.test.tsx`, `teaching.test.tsx`, `admin.int-spec.ts` (còn đòi bước MFA đã bỏ). **Chưa commit:** từ 09:17 một phiên khác ghi thêm module showcase, operations (kèm 2 migration) vào cùng thư mục làm việc. Kết quả test trên là của mã trước thời điểm đó.

## Phiên 2026-12-17 (đợt 3): kiểm lại tiến độ (chỉ tài liệu)

**File đổi:** `docs/PROJECT_PROGRESS_REPORT.md` (viết lại toàn bộ), `PROJECT_STATUS.md`, `HANDOVER.md`, `CHANGELOG.md`. Không sửa mã nguồn, không commit.

**Lệnh đã chạy:** `git status`, `git diff`, `grep`, hai script Python tạm (đối chiếu route với lời gọi web; cộng số liệu báo cáo). Không chạy test, lint, typecheck, build, ứng dụng.

**Kết quả:** 26/143 requirement DONE về mã (P1 26/76); task phát triển 35/87. WEB-12 hạ từ DONE về PARTIAL (chỉ một địa chỉ chung, không có thông tin từng cơ sở).

**Phát hiện mới (đọc mã, chưa tái hiện):** ADMISSIONS không ghi danh được lớp từ màn lead (thiếu `classes:manage`); MARKETING mở lead đã nhập học sẽ thấy lỗi ở thẻ ghi danh (thiếu `students:read`).

**Blocker:** Q02, Q07, Q08; câu hỏi B1–B7. Đợt mã C1, H1–H5 chưa chạy test, chưa commit.

**Task tiếp theo (chờ duyệt):** chạy test và commit; (1) buổi quá giờ (B1); (2) thông tin từng cơ sở trên trang liên hệ; (3) học viên mở học liệu; (4) phụ huynh xem điểm danh, bài đã nộp. Đủ 10 task ở mục 14 của báo cáo.

## Phiên 2026-12-17 (đợt 2): C1, H1–H5 (chưa commit, UNVERIFIED)

**Đã làm:** bắt đầu/hoàn thành/xác nhận buổi (`session-lifecycle.tsx`); cổng giáo viên "Lớp của tôi" và bài cần chấm, học viên cần hỗ trợ; học bù (`GET classes/:id/absences`, `GET sessions/:id/makeup-options`, `makeup-card.tsx`); sửa lớp, giáo viên, phòng, thêm buổi (`POST classes/:id/sessions`, `class-edit.tsx`); form tư vấn thêm ngày sinh, chương trình; nhập học chọn hồ sơ có sẵn (`GET leads/:id/student-matches`, `GET leads/:id/admission`); sửa lead, sửa phụ huynh; website: form nhanh, lọc khóa học và lịch, phân trang tin, nút liên hệ, bản đồ, chia sẻ, canonical/OG/JSON-LD; công nợ theo cơ sở/khóa; `restore-check.sh` thêm bảng; trang `/staff`.

**Không có migration, không đổi schema.** Migration bỏ unique index `leads.student_id` bị chế độ quyền của Claude Code chặn, đã thay bằng cách không đổi schema (D-052).

**Lệnh đã chạy:** chỉ `prettier --write` trên tệp mã đã sửa. Sau đó, theo yêu cầu người dùng: `npm run typecheck` exit 0, `npm run build` exit 0, không cần sửa lỗi nào. Không chạy test, lint, ứng dụng.

**Rủi ro:** test cũ có thể đỏ (schema dashboard và báo cáo tài chính thêm trường; form và hộp thoại nhập học đổi). Chạy test trước khi dùng.

**Task tiếp theo:** (1) chạy test khi người dùng cho phép; (2) M8 học viên mở học liệu; (3) WEB-29 thư viện media, banner; (4) LMS-26 câu kéo thả/mã code; (5) CRM-05/09/14/21. Câu hỏi: `docs/BLOCKERS_AND_DECISIONS.md`.

## Phiên 2026-12-16: tìm kiếm F07 (chưa commit, đang ở `main`)

Tìm kiếm hợp đồng/công nợ và snapshot cho danh sách công nợ. File: `contracts/src/index.ts`, `backend-core/src/billing/application/{contracts,payments}.ts`, `web/src/features/billing/{contracts-panel,receivables-panel}.tsx`, `billing.test.tsx`, `billing.int-spec.ts`, docs. Kết quả lệnh: `PROJECT_STATUS.md`. DB local mới: `futuretech_f07s`, `futuretech_e2e_f07s` (bỏ), `futuretech_e2e_f07s2`.

Lưu ý: đừng nạp `.env` vào shell trước `npm run build` (`NODE_ENV=development` làm `next build` đỏ).

Task tiếp theo: người dùng demo F07 và xác nhận D-049; quyết định có làm WEB-29 (thư viện media, P1 Bắt buộc, đã hoãn ở D-042/D-043) không.

## Vừa hoàn thành (commit trước)

F07 (REVIEW): phân trang `/contracts` và `/receivables`, lọc trạng thái và cộng tiền bằng SQL (`billing/application/access.ts`: `balances`, `owedColumns`), phiên database ép UTC, khóa ghi danh khi xác nhận hợp đồng. Security review độc lập đã chạy. Chi tiết và kết quả lệnh: `PROJECT_STATUS.md`.

File đổi: `backend-core/src/billing/application/*`, `contracts/src/index.ts`, `database/src/index.ts` (export thêm giá trị `Prisma`, `timezone=UTC`), `billing.controller.ts`, `web/src/features/billing/*`, `billing.int-spec.ts`.

Lệnh đã chạy: lint, typecheck, format:check, build, test, test:integration, test:e2e, gitleaks qua Docker. Đã tạo thêm DB local `futuretech_f07p`, `futuretech_f07p_test`, `futuretech_e2e_f07p`, `futuretech_e2e_f07p2`.

## Git

`feat/F00-bootstrap` → `F01-identity` → `F02-people` → `F05-curriculum` → `F06-academic` → `F08-teaching` → `F03-crm` → `F04-website` (đã push) → `F09-assessment` (đã push) → `F10-parent-notifications` (đã push) → `F11-migration` (đã push) → `F12-reporting` (đã push) → `F07-billing` (commit `92864a8` đã push; phân trang `743db90` đã push). Đã merge (fast-forward) vào `main` tại `1149488`, CI xanh ở commit đó.

## Trạng thái máy local

DB dev có dữ liệu giả do E2E tạo. 3 container `futuretech-*` đang chạy. Sau khi pull: `npm ci`, `npm run db:migrate:deploy` (migration có `CREATE EXTENSION btree_gist`, cần quyền tạo extension), `npm run build`.

## Quyết định mới

Không có. Chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-049.

## Lưu ý

- Quyền học vụ nằm ở `backend-core/src/academic/application/access.ts`; sửa phải chạy academic.int-spec.
- Lock lớp theo thứ tự id (`lockClasses`) để tránh deadlock.
- Test dùng ngày tương đối so với hôm nay (giờ Việt Nam); đừng đóng cứng ngày.
- Quyền giảng dạy: `teaching/application/lessons.ts`; cửa sổ ở `teaching/domain/windows.ts`; allowlist ở `hosts.ts`. Ghim phiên bản: `academic/application/pin.ts` (bắt đầu, hoàn thành, lưu tiến độ).
- CRM: `backend-core/src/crm`; khóa liên hệ qua `lockContacts` (đã sắp xếp), phân lead qua `nextAssignee`. Form công khai `POST /public/leads`, giới hạn 30 lần/giờ/IP. DB dev có thể đầy cơ sở do E2E; chạy E2E trên DB mới (`CREATE DATABASE`, `db:migrate:deploy`, `db:seed`, đặt `DATABASE_URL`).
- Website: `backend-core/src/cms`, trang công khai `apps/web/src/app/(site)`; API công khai `/public/*`; bản đăng là snapshot `published` của `site_pages`. Trang công khai luôn `force-dynamic`, không dùng `loading.tsx` gốc (làm trang không tồn tại trả 200). Cấu hình site là một bản ghi chung: E2E sửa nó chỉ ở project desktop.
- Prisma bỏ điều kiện quan hệ rỗng trong `OR`.

- Chấm điểm: `backend-core/src/assessment`; đăng bài sao chép câu hỏi vào `assignments.questions` (khóa đáp án không bao giờ gửi học viên: xem `student.ts` `shown`). Điểm cao nhất của các lần làm được tính; chỉ bài ĐÃ ĐÓNG tính vào chứng chỉ, bài không làm tính 0. Khóa dòng ghi danh (`lockEnrollment`) để đếm lượt làm.
- Học viên test: tạo `User` với grant STUDENT rồi gán `Student.userId`. E2E assessment dựng dữ liệu qua API bằng phiên admin; giáo viên phải đổi mật khẩu trước khi được gán khóa.
- E2E full chạy song song có thể quá 5 giây ở vài bước (academic, assessment) khi máy tải nặng; chạy lại riêng thì xanh.

- Thông báo: `backend-core/src/notifications`; `notifyStudents` ghi trong giao dịch của sự kiện, `dedupeKey` + unique (userId, dedupeKey) chặn trùng. Người nhận = tài khoản học viên + phụ huynh liên kết đã xác minh, chưa thu hồi. Chưa có kênh ngoài.
- Nhập/xuất: `backend-core/src/integrations`; CSV tự viết (`domain/csv.ts`, không thêm thư viện), cột mẫu ở `domain/student-rows.ts`. Quyền `integrations:manage` (ADMIN). `(source, kind, externalId)` unique; khóa `pg_advisory_xact_lock` theo nguồn. Báo cáo tiến độ: `backend-core/src/reporting`.
- Integration test dùng DB `<tên>_test` không bao giờ dọn; sau nhiều lần chạy `cms.int-spec` (2 test danh sách công khai bị cắt ở 100) có thể đỏ. Chạy với `DATABASE_URL` trỏ DB mới (đã làm với `futuretech_f11`, `futuretech_e2e_f11`).
- Báo cáo: `backend-core/src/reporting/application/business-reports.ts`; kỳ theo ngày giờ Việt Nam; tỷ lệ trả `null` khi mẫu số 0 (UI hiện N/A); `revenue`, `costPerLead`, `cac` luôn `null` tới khi có F07 và chi phí chiến dịch.
- Học phí: `backend-core/src/billing`; tiền là số nguyên VND; `payments` chỉ ghi thêm (trigger) nên sửa sai bằng phiếu hoàn; khóa dòng `receivables` khi ghi tiền. Công nợ không được gắn vào quyền học.
- E2E: danh sách cơ sở API chỉ trả 100 đầu, dùng `?search=<run>` khi tìm cơ sở trong test.

## Bối cảnh

Chờ người dùng demo F07. Mọi phase P1 trong plan đã có code (REVIEW); còn lại là UAT và trả lời Q01–Q13.

## Bổ sung theo yêu cầu người dùng: tài khoản demo (2026-12-16)

Đã thêm lệnh root `npm run accounts:demo`, CLI tại
`packages/backend-core/src/identity/cli/create-demo-accounts.ts`. Chỉ local,
NODE_ENV development/test; không chạy trong startup hoặc seed thông thường.
Đã chạy trên DB local futuretech: tạo 12 tài khoản email (mỗi role một tài khoản)
và một học viên code-only, cơ sở DEMO, liên kết phụ huynh giả đã xác minh.
Thông tin đăng nhập ở file root `.env.demo-accounts.<id>.json` bị Git bỏ qua.
Mật khẩu tạm ngẫu nhiên, bắt buộc đổi. Không còn xác thực hai bước (D-050).
Chạy lại không reset mật khẩu, không mở khóa hoặc sửa quyền cũ. CUSTOMER_CARE
vẫn không có quyền nghiệp vụ. Chưa tạo lớp/ghi danh. Không commit/push.

Kiểm tra thực tế: build database/backend-core exit 0; xác minh đủ 13 role,
12 hash mật khẩu khớp file cấp, bắt buộc đổi mật khẩu, học viên không có email,
liên kết phụ huynh hợp lệ; chạy lại tạo 0 tài khoản email và giữ nguyên bản ghi User
cùng grants; chặn production và database remote trước kết nối. Các kiểm tra này
exit 0. Không chạy UAT qua trình duyệt.

Validation demo accounts (2026-12-16): backend-core lint/typecheck exit 0; unit 223/223 passed; Prettier check (CLI, manifests, README) exit 0; git diff --check exit 0; credential file confirmed Git-ignored.

## Phiên 2026-12-17 (đợt 9): tiếp tục, không kiểm thử (chưa commit, UNVERIFIED)

**Đã viết:** bảng "Đợt 9" trong `AUTONOMOUS_TASK_QUEUE.md`. File mới chính: `family/application/messages.ts`, `crm/application/routing.ts`, `web/features/family/messages-card.tsx`, `web/features/crm/routing-rules.tsx`, `web/lib/ics.ts`, `web/components/print-button.tsx`, `web/public/{sw.js,offline.html}`, trang `staff/notifications`, `teacher/notifications`.

**Migration mới (viết tay, chưa áp dụng; tổng 18 chờ):** `20261218020000_applications_ticket_due`, `20261217220000_student_messages`, `…230000_lead_routing`, `20261218000000_code_question`, `…010000_class_meeting_url`.

**API mới:** `GET/POST me/children/:id/messages`, `GET/POST students/:id/messages`, `GET/POST lead-routing-rules`, `POST lead-routing-rules/:id/remove`. `me/notifications` nay mở cho mọi tài khoản đăng nhập (chỉ thấy thông báo của mình).

**Lệnh đã chạy:** chỉ `prettier --write` (tệp parse được). Không generate, typecheck, lint, build, test.

**Rủi ro:** test cũ có thể đỏ (`revenue` của chiến dịch, quyền `me/notifications`, `nextAssignee` đổi tham số).

**Task tiếp theo:** khi được phép: áp dụng migration trên DB mới, sinh Prisma client, `typecheck`, `build`, sửa lỗi. Nếu chưa: mục "Còn làm được" của đợt 9, bắt đầu từ CRM-15.
