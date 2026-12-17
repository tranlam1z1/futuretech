# Project Status

## Hoàn tất test P1 (2026-12-17, REVIEW)

- 14 mã P1 cuối cùng lên DONE: LMS-25, 29, 33, 37, 47; WEB-02, 07, 12, 24, 29, 32; CRM-05, 14, 46. DONE 57/143 = 39,9%; P1 57/76 = 75,0%; P1 không còn UNVERIFIED (còn 18 PARTIAL, 1 BLOCKED, phần lớn chờ bên ngoài hoặc PO).
- Lỗi đã sửa: "hôm nay" tính theo ngày UTC (lệch từ 0 đến 7 giờ sáng) ở lịch công khai, lớp và bảng giá trên trang khóa học, hạn mặc định phiếu hỗ trợ; gợi ý ưu đãi bỏ sót ưu đãi hết hạn đúng hôm nay (cả ngày). Helper chung `packages/backend-core/src/vn-day.ts`.
- Security review (agent, chưa độc lập): API mở, webhook, tệp, nhập .xlsx/Sheets, thông báo đẩy, mã đăng nhập học viên. Sửa 2 điểm: tìm và gắn trẻ vào ảnh theo phạm vi cơ sở của người soạn (D-066); webhook từ chối mọi IPv6 bắt đầu bằng `::`. Chấp nhận: giáo viên lấy mã đăng nhập của học viên lớp mình là đăng nhập được thay em (có audit); `/open/leads` không có giới hạn theo giờ riêng và bỏ reCAPTCHA (chỉ chủ API key).
- Đã chạy: format:check, lint 10/10, typecheck 10/10, unit (backend-core 250, web 165, api 7, ui 3), build 6/6: đạt. Integration api 349/349, database, worker đạt (DB tạm, đã xóa). E2E (DB tạm, TZ=UTC, `E2E_WEB_PORT=3005` khớp `APP_ORIGIN` trong `.env`): 36 passed, 2 skipped, 0 failed, kể cả `curriculum.spec`.
- Chưa UAT. Chưa commit.

## Kiểm chứng 31 mã P1 UNVERIFIED (2026-12-17, REVIEW)

- 17 mã lên DONE (test server + màn hình đạt): LMS-08, 21, 26, 38, 43; WEB-01, 03, 04, 06, 09, 22, 28; CRM-08, 11, 26, 39, 40. DONE 43/143 = 30,1%; P1 43/76 = 56,6%. 14 mã P1 còn UNVERIFIED (màn hình hoặc một phần phạm vi chưa có test): xem mục 6 `PROJECT_PROGRESS_REPORT.md`.
- Test mới: `crm-p1.int-spec.ts`, `website-p1.int-spec.ts`, thêm vào assessment, billing, notifications, reports, teaching; E2E `website-pages.spec.ts`.
- Lỗi tìm thấy và đã sửa: báo cáo kênh bỏ sót chi phí chiến dịch bắt đầu đúng ngày cuối kỳ (`business-reports.ts`). Còn mở: "hôm nay" tính theo ngày UTC ở vài truy vấn ngày (lệch 0–7 giờ sáng).
- Đã chạy: format:check, lint 10/10, typecheck 10/10, test (unit), build 6/6: đạt. Integration api 345/345, database và worker đạt (DB tạm `futuretech_p1v`). E2E (DB tạm `futuretech_e2e_p1v`, TZ=UTC, `E2E_WEB_PORT=3100` vì cổng 3000 bị ứng dụng khác giữ): 34 passed, 2 skipped, 2 failed ở `curriculum.spec` (CORS kho lưu trữ chỉ cho `APP_ORIGIN` cổng 3000): **chưa kiểm được**.
- Chưa UAT. Chưa commit.

## Chấm lại 143 mã sau D-065 (2026-12-17)

- DONE 26/143 (không đổi); UNVERIFIED 65; PARTIAL 35; TODO 11; BLOCKED 6. DONE + UNVERIFIED 91/143 = 63,6% (P1 57/76 = 75,0%); đã có mã 126/143 = 88,1%.
- Đổi trạng thái: CRM-26, INT-14 PARTIAL → UNVERIFIED; LMS-47 BLOCKED → UNVERIFIED (Q07 vẫn cần luật sư rà soát). CRM-30, LMS-50, CRM-47, CRM-34 giữ PARTIAL, chỉ sửa ghi chú.
- Chỉ đối chiếu PRD, D-065 và diff commit `f32ea25`; không chạy lại test. Chi tiết: [PROJECT_PROGRESS_REPORT.md](PROJECT_PROGRESS_REPORT.md).

## Quyết định thay PO, D-065 (2026-12-17, REVIEW)

- Mã: B1 (bắt đầu muộn, học vụ hoàn thành buổi quá giờ đã điểm danh), B2b (bỏ unique lead–học viên), B3 (gán doanh thu theo lead gần nhất trước hợp đồng), B4 (CSKH xem lịch lớp), B18 (xóa hồ sơ ứng tuyển sau 365 ngày), Q04 (bảo lưu tối đa 2 lần; gợi ý hoàn phí), Q07 (đồng ý đăng ảnh của phụ huynh; ảnh công khai phải gắn trẻ đã đồng ý; rút đồng ý thì gỡ ảnh).
- Migration `20261224000000_po_delegated_policies` (chỉ thêm, đổi index, điền bù liên kết lead); đã áp vào DB dev.
- Kiểm tra: format:check, lint 10/10, typecheck 10/10, `tsc -p tests`, build 6/6 exit 0; unit backend-core 242, web 120, ui 3; integration (DB tạm, đã xóa) api 314/314, database 29, worker 2; `prisma migrate diff` rỗng; câu điền bù chạy thử đúng trong giao dịch rollback.
- E2E (DB tạm, TZ=UTC, web cổng 3100 vì 3000 bị tiến trình khác giữ): 29 passed, 2 skipped, 5 failed lần đầu. 3 lỗi do spec gắn cứng origin 3000: chạy bản sao tạm đổi origin thì assessment đạt, crm lộ lỗi chờ trang (đã sửa spec, 4/4 đạt). curriculum ×2 (tải tệp, CORS kho lưu trữ chỉ cho 3000): **chưa kiểm được**.
- Chưa E2E cho màn mới (thẻ đồng ý, gắn trẻ vào ảnh, gợi ý hoàn phí, nút hoàn thành buổi đã qua); có unit web cho thẻ đồng ý. Q07 chưa được luật sư rà soát: chưa dùng dữ liệu thật.

## Việc không phụ thuộc ai (2026-12-17)

- .xlsx: đã giới hạn dung lượng sau giải nén (D-064). backend-core typecheck, lint, unit 235/235, prettier đạt. Chưa chạy integration, E2E cho thay đổi này.
- `npm audit` 22 moderate: chấp nhận tạm (D-064), chưa sửa.
- WEB-17 A/B test đã có từ đợt 13 (`/p/lp-x` và `lp-x-b`); ghi "chưa làm" ở đợt 12 đã cũ.
- Còn lại đều chờ duyệt hoặc bên ngoài: CSP script, dịch cổng (WEB-26), và các mục trong `BLOCKERS_AND_DECISIONS.md`. UAT chưa thử.

## Xử lý việc tồn (2026-12-17, sau E2E đợt 18)

- Security review (đọc mã, do chính agent, không độc lập): API mở, webhook, Google Sheets, .xlsx, push, tệp hồ sơ, mã đăng nhập học viên. Không thấy lỗ hổng phân quyền hay SSRF nghiêm trọng.
- Sửa: webhook có thể bỏ sót sự kiện; ô chọn cơ sở và lớp chỉ tải 100 mục; `unzipper` (high) và `uuid` trong `exceljs`; `restore-check.sh` thiếu bảng mới.
- lint, typecheck, format:check, build exit 0; unit: backend-core 233, web 117, api 7, ui 3; integration (DB tạm): api 306/306, database và worker đạt; E2E (DB tạm, TZ=UTC, cổng 3100/3101 vì 3000 đang bị tiến trình khác giữ): 34 passed, 2 skipped; `identity.spec` desktop trên DB dev đạt. Sao lưu mã hóa + `restore-check.sh` trên DB dev: đạt; sai mật khẩu: exit 1.
- Còn mở: `npm audit` 22 moderate; .xlsx chưa giới hạn dung lượng sau giải nén (chỉ ADMIN gọi được); UAT chưa thử.

## Bắt đầu nghiệm thu (2026-12-17)

- Cổng tự động: lint, typecheck, format:check, build exit 0; unit: backend-core 223, web 116, api 7, ui 3; integration (DB tạm): api 306/306, database và worker đạt; E2E (DB tạm, TZ=UTC): 34 passed, 2 skipped. `npm audit`: 25 lỗ hổng (2 high, 23 moderate), chưa sửa. Lần E2E đầu đỏ 22 test vì hai server cũ giữ cổng 3000/3001; đã tắt (được người dùng đồng ý) và chạy lại đạt.
- UAT theo `UAT_CHECKLIST.md`: chưa thử, chưa ký.

## Kiểm E2E đợt 18 (2026-12-17)

- E2E trên DB tạm (TZ=UTC): 34 passed, 2 skipped. Chạy trên cổng 3100/3101 vì 3000/3001 bị server cũ giữ; `localhost:3000` trong spec và CORS storage được sửa tạm, đã hoàn lại.
- Spec tạm thử 7 mã đợt 18 trên trình duyệt desktop: đạt (đã xóa). Không thử mobile, popup kiểu rời trang, nhập thật .xlsx.
- Lỗi đã sửa: nút lưu mẫu chứng chỉ trùng tên với nút `Lưu` (làm 4 spec đỏ), đổi thành `Cập nhật mẫu chứng chỉ`; `/certificates` vi phạm accessibility (`dl role=status`).

## Đợt 18 (2026-12-17, UNVERIFIED)

- LMS-08, LMS-15, LMS-29, LMS-33, WEB-15, WEB-19, CRM-46: đã viết mã.
- Đã chạy: `db:generate`, `typecheck` 10/10, `lint` 10/10, `test` (backend-core 223, web 116, ui 3), `build` 6/6, `format:check` đạt; integration trên DB tạm: database 29, worker 2, api 303/305 rồi chạy lại `assessment` và `cms` đạt sau khi sửa test; `prisma migrate diff` rỗng. Migration mới đã áp vào DB dev. Không chạy E2E, chưa thử trên trình duyệt.

## Chấm lại 143 mã (2026-12-17, sau đợt 17)

- DONE 26/143 (không đổi); UNVERIFIED 55; PARTIAL 44; TODO 11; BLOCKED 7. DONE + UNVERIFIED 81/143 = 56,6% (P1 51/76 = 67,1%).
- Chi tiết: [PROJECT_PROGRESS_REPORT.md](PROJECT_PROGRESS_REPORT.md).

## Đợt 17 (2026-12-17, REVIEW)

- LMS-25, LMS-29, LMS-33, LMS-37, CRM-22, CRM-42: đã viết mã. CRM-09, LMS-46, WEB-32: PARTIAL/UNVERIFIED (chỉ ẩn bước; push và reCAPTCHA chưa chạy với khóa thật).
- Kiểm tra: unit và web test đạt (backend-core 221, web 114); lint 10/10; build 6/6; integration 300/303 lần chạy chung, 2 file lỗi chạy riêng lại đều đạt (giới hạn tần suất dùng chung Redis, không ổn định); migration khớp schema trên DB tạm.
- `typecheck` 8/10: lỗi ở `packages/ui/src/contrast.test.ts` và `apps/api/test/people.int-spec.ts` (file của phiên làm việc khác đang sửa).
- UNVERIFIED: chưa E2E, chưa thử trên trình duyệt, chưa security review API tệp mới.

## Đợt 16 (2026-12-17, REVIEW)

- CRM-02, WEB-10, WEB-14, WEB-27, LMS-04, LMS-30, LMS-40, LMS-49, CRM-46: đã viết mã (quyết định ở D-059, D-060).
- WEB-26: PARTIAL, mới dịch trang đăng nhập và thông báo lỗi; nội dung các cổng chưa dịch.
- Kiểm tra: lint 10/10; unit và web test đạt (backend-core 221, web 114, ui 3); integration 301/303, 2 test `hardening` chưa đạt (chạy riêng: 3 test).
- UNVERIFIED: chưa chạy E2E, chưa thử giao diện trên trình duyệt (gồm tải tệp offline LMS-04 và link Google Sheets thật).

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

## Đợt 10 (2026-12-17, UNVERIFIED)

- Đã viết: WEB-04 (lộ trình theo tiên quyết; giáo viên, FAQ theo trang khóa), WEB-15 (trường, lớp của con), WEB-19 (popup theo trang), CRM-15 (tệp của học viên, hợp đồng, phiếu thu, nhân viên), CRM-20 (nhắc sau học thử, mời tái đăng ký), CRM-32 (kiểm kê, bảo trì), CRM-33 (hợp đồng, chứng chỉ, lịch dạy), CRM-39 (doanh thu theo tư vấn viên), LMS-15 (xem ảnh bài học theo từng bước), LMS-44 (điểm thấp, bỏ bài), LMS-45 (điểm hài lòng theo giáo viên).
- Migration mới `20261219000000_remaining_features` (viết tay, chưa áp dụng vào DB nào).
- Đã chạy: `db:generate`, `typecheck` (10/10), `lint` (10/10), `prettier --check`, `build` (6/6): đạt.
- Chưa chạy (người dùng yêu cầu không test): unit, integration, E2E, áp dụng migration, mở ứng dụng. Chưa security review API tệp mới `record-files`, `record-file`.
- Chưa làm: WEB-26 (đa ngôn ngữ). Phần chờ bên ngoài/PO giữ nguyên trong `BLOCKERS_AND_DECISIONS.md`.
- Trạng thái: UNVERIFIED.

## Kiểm lại tiến độ 2026-12-17 (commit `2c112af`)

- DONE 26/143 = 18,2% (P1 26/76 = 34,2%); DONE + UNVERIFIED 49/143 = 34,3% (P1 39/76 = 51,3%); đã có mã 120/143 = 83,9%.
- `lint`, `format:check`, `typecheck`, unit, `build`: exit 0. Integration, E2E không chạy lại.
- DB dev còn 18/35 migration chưa áp dụng. Chưa UAT, chưa security review. Chưa Production Ready.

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

## Đợt 9 (2026-12-17, UNVERIFIED)

DONE 26/143 (không đổi); UNVERIFIED 23; PARTIAL 71; TODO 16; BLOCKED 7. DONE + UNVERIFIED 49/143 = 34,3% (P1 39/76 = 51,3%). 18 migration chờ áp dụng. Chưa typecheck, build, test, chạy.

## Đợt tự động 2026-12-17 (UNVERIFIED)

Thêm mã cho khoảng 45 requirement (gồm P2, P3), phần lớn mới phủ một phần phạm vi PRD. Chưa typecheck, build, test, chạy; không requirement nào được đánh DONE từ đợt này. Chi tiết: `AUTONOMOUS_TASK_QUEUE.md`. Testing: DEFERRED. Chưa Production Ready.

Đợt 8 cùng ngày: thêm khung giờ học thử, điểm theo chương, NPS, giáo viên/FAQ, vá SSRF webhook. UNVERIFIED; 13 migration chưa áp dụng. Vẫn còn TODO (WEB-26) và PARTIAL.

Cập nhật: 2026-12-17

## Tiến độ mã nguồn (đánh giá 2026-12-17, sau đợt 8)

Chi tiết: [PROJECT_PROGRESS_REPORT.md](PROJECT_PROGRESS_REPORT.md). Chấm trên giấy; không chạy test, lint, typecheck, build.

| Chỉ số                       | Giá trị                                        |
| ---------------------------- | ---------------------------------------------- |
| Requirement DONE, toàn dự án | 26/143 = 18,2%                                 |
| P1 / P2 / P3 DONE            | 26/76 · 0/39 · 0/14                            |
| UNVERIFIED (đợt tự động)     | 18                                             |
| PARTIAL / TODO / BLOCKED     | 75 / 17 / 7                                    |
| Task phát triển DONE         | F00–F12 35/56 = 62,5%; toàn plan 35/87 = 40,2% |

Đợt C1, H1–H5: **REVIEW**. Kiểm thử 2026-12-17, local: lint, typecheck, format:check, build exit 0; unit: backend-core 208, web 114, api 7, ui 3; integration: database 29, api 300, worker 2 (DB mới `futuretech_c1h5`); E2E 34 passed, 2 skipped (DB mới `futuretech_e2e_c1h5`, TZ=UTC). Lần đỏ đã gặp: integration `teaching` timeout 5000 ms ở `beforeAll` (chạy riêng và chạy lại đều xanh); E2E `assessment` một lần chậm ở bước lưu gói học phí (chạy lại 34/34). Chưa viết test riêng cho API mới (thêm buổi, buổi vắng, buổi học bù, gợi ý hồ sơ, tình trạng ghi danh); chưa UAT. PRD NFR-03 không đạt (MFA đã bỏ, D-050). Còn mở: B1 (buổi quá giờ).

## Giai đoạn hiện tại

**F07 — Học phí và hợp đồng: code xong, REVIEW** (chờ demo/UAT; D-048 đã xác nhận, D-049 chờ xác nhận). Nhánh `feat/F07-billing`.
PRD ID đã nghiệm thu: 0/143 (khác với “DONE về mã” ở trên).

## Phase trước

| Phase                         | Trạng thái                | Nhánh                           |
| ----------------------------- | ------------------------- | ------------------------------- |
| F00 Bootstrap                 | DONE, Gate G0 đạt         | `feat/F00-bootstrap`            |
| F01 Identity                  | REVIEW                    | `feat/F01-identity`             |
| F02 Hồ sơ học viên, phụ huynh | REVIEW                    | `feat/F02-people`               |
| F05 Chương trình, học liệu    | REVIEW; D-031 đã xác nhận | `feat/F05-curriculum`           |
| F06 Học vụ, lịch, điểm danh   | REVIEW; D-035 đã xác nhận | `feat/F06-academic`             |
| F08 Giảng dạy tại lớp         | REVIEW; D-039 đã xác nhận | `feat/F08-teaching`             |
| F03 CRM tuyển sinh            | REVIEW; D-041 đã xác nhận | `feat/F03-crm`                  |
| F04 Website và CMS            | REVIEW; D-043 đã xác nhận | `feat/F04-website`              |
| F09 Bài tập, chứng chỉ        | REVIEW; D-044 đã xác nhận | `feat/F09-assessment`           |
| F10 Cổng phụ huynh, thông báo | REVIEW; D-045 đã xác nhận | `feat/F10-parent-notifications` |
| F11 Migration, liên thông     | REVIEW; D-046 đã xác nhận | `feat/F11-migration`            |

Mọi nhánh đã merge vào `main` (fast-forward, `1149488`, 2026-12-16). Phase vẫn REVIEW: chưa UAT.

## Task F07

| Task             | PRD ID                 | Trạng thái | Bằng chứng                                    | Còn lại                                  |
| ---------------- | ---------------------- | ---------- | --------------------------------------------- | ---------------------------------------- |
| F07-01 BA        | CRM-24, CRM-25, CRM-26 | REVIEW     | plan F07; D-048                               | D-048 đã xác nhận; Q04/Q05               |
| F07-02 DB/domain | như trên               | REVIEW     | migration `billing*`; money.spec; database 29 | bảo lưu, chuyển lớp tính lại tiền, combo |
| F07-03 API       | như trên, CRM-41       | REVIEW     | integration billing 23/23                     | xuất báo cáo, hóa đơn điện tử (P2)       |
| F07-04 UI        | như trên               | REVIEW     | web unit 6; 3 màn; E2E                        | cổng phụ huynh (D-048 để ngoài)          |
| F07-05 QA        | như trên               | REVIEW     | E2E assessment mở rộng (giá → hợp đồng → thu) | security review độc lập đã chạy; đã sửa  |

## Gate F07

| Tiêu chí (plan)         | Kết quả                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| Thu lặp không nhân đôi  | đạt (cùng khóa: một phiếu, kể cả gửi đồng thời; 5 lần thu đủ đồng thời chỉ 1 thành công) |
| Tổng tiền đúng VND      | đạt (số nguyên, ràng buộc DB, đợt cộng đúng tổng)                                        |
| Không tự khóa học do nợ | đạt (công nợ không đổi ghi danh)                                                         |
| Quyền kế toán           | đạt (cơ sở khác 404, vai trò khác 403, hoàn phí chỉ quản lý)                             |
| Blocker                 | Q04/Q05 (chính sách), thanh toán online P2/TBD                                           |

## Kiểm thử gần nhất (2026-12-16, local, sau phân trang F07)

lint, typecheck, format:check, build: exit 0 · unit: backend-core 223, web 114, api 7, ui 3 · integration: api 308/308, lệnh `test:integration` exit 0 (DB `futuretech_f07p`) · E2E 34 passed, 2 skipped có sẵn (DB mới `futuretech_e2e_f07p2`, TZ=UTC) · gitleaks (51 commit): không phát hiện.

Lần đỏ đã gặp, chạy lại thì xanh, chưa rõ nguyên nhân: (1) một lần integration đỏ 2 test (hủy hợp đồng đua với thu tiền; tài khoản chưa đăng nhập xong), chạy lại 2 lần 308/308 và riêng billing 6 lần 26/26; (2) một lần E2E `integrations` đỏ vì màn đăng nhập báo "Không kết nối được máy chủ", chạy lại cả bộ 34/34.

Security review độc lập (bản sửa F07 và phân trang): không CRITICAL/HIGH/MEDIUM, 3 LOW; đã sửa 2, còn 1 (xem Tồn đọng). Hai bản sửa đó chưa được review lại.

## Bổ sung F07: tìm kiếm (2026-12-16, chưa commit)

Ô tìm theo tên học viên hoặc số hợp đồng cho `/staff/contracts` và `/staff/receivables` (tổng tiền theo kết quả tìm); tổng và dòng công nợ đọc trong một snapshot `RepeatableRead`.

Đã chạy: lint, typecheck, format:check, build: exit 0 · unit: backend-core 223, web 115, api 7, ui 3 · integration 309/309 (DB mới `futuretech_f07s`) · E2E 34 passed, 2 skipped (DB mới `futuretech_e2e_f07s2`, TZ=UTC). Chưa chạy gitleaks (chạy trước khi commit). Review độc lập bản diff và code billing hiện tại: không CRITICAL/HIGH/MEDIUM; một nghi vấn (`page` rất lớn gây 500) đã kiểm bằng test, trả 200. Chưa test tự động cho tính nhất quán snapshot.

## Tồn đọng

- Traceability chưa có mục cho F09–F12.

- F07: chính sách hoàn phí/bảo lưu/chuyển lớp chưa chốt (Q04); bảng giá và ưu đãi thật chưa có (Q05); chưa combo, ưu đãi tự động, hóa đơn điện tử (CRM-27), thanh toán online, ký số, nhắc nợ, cổng phụ huynh xem học phí (LMS-39/40), tư vấn viên lập hợp đồng.
- F12: chưa doanh thu theo tư vấn viên, CAC (chi phí chiến dịch CRM-08), xuất Excel/PDF và gửi định kỳ (CRM-42), drill-down, báo cáo tiến độ theo khóa (có theo lớp ở F11), pilot/UAT thật. Định nghĩa KPI đã được xác nhận cùng D-047.
- F11: chưa đọc cột PSE ONE (Q02), chưa nhập lớp/công nợ (F07), chưa webhook và API mở có khóa, chưa diễn tập hoàn tác lô nhập, chưa nhập Google Sheets trực tiếp (chỉ CSV), xuất chỉ học viên, báo cáo chưa có "thời gian học" và chưa lọc theo khóa/cơ sở trên UI.
- F10: chưa email/Zalo ZNS/SMS (CRM-17, INT-04, INT-13), chưa nhắn tin giáo viên–phụ huynh, ảnh/video trong báo cáo, nhắc lịch, báo đã đọc theo kênh, outbox/thử lại (chưa cần vì chỉ có kênh trong ứng dụng).
- F09: chưa câu kéo thả và mã code (cần môi trường chạy riêng), chưa tải tệp bài nộp, chưa cuộc thi/huy hiệu (LMS-30..32), chưa rubric tùy chỉnh theo khóa (LMS-28 P2), chưa file chứng chỉ PDF và kiểm tra chứng chỉ công khai, chưa nhận xét định kỳ gửi phụ huynh (F10), nộp muộn chỉ gắn cờ, trợ giảng chưa xem bài nộp.
- Nhắc lịch qua Zalo/email, đồng bộ Google Calendar: chưa có tích hợp.
- F03: chưa kéo thả thẻ (dùng ô chuyển bước), chưa chấm điểm lead (CRM-07), chưa chi phí mỗi lead (CRM-08), chưa nhắc việc qua email/Zalo, chưa bàn giao CSKH, chưa test đầu vào (GAP-01), chưa cảnh báo lead tồn.
- F04: chưa thư viện media/ảnh (WEB-29), thư viện ảnh/video, cảm nhận, chat, popup; chưa CSP; tracking BLOCKED tới khi có tài khoản; nội dung thật cần Q01/Q12; production cần `TRUST_PROXY_HOPS` ≥ 1.
- Học viên chưa mở học liệu trên cổng học viên (LMS-41 một phần), chưa có nhật ký truy cập, SSO (INT-08).
- Phụ huynh chưa xem điểm danh của con (LMS-38, F10).
- Khi một ghi danh bị cho nghỉ, điểm danh cũ vẫn giữ; chưa có quy tắc hiển thị.
- Tồn đọng F01/F02/F05: UI đổi mật khẩu, quét mã độc tệp, backup tự động, Dockerfile.
- Danh sách cơ sở trong form chỉ tải 100 cơ sở đầu (sắp theo mã); DB dev đã tích tụ hơn 100 cơ sở do E2E nên E2E local có thể fail ở bước chọn cơ sở. CI dùng DB mới nên không bị. Cần ô chọn có tìm kiếm khi số cơ sở lớn.
- E2E F08 24/24 trên DB mới (giả lập CI, TZ=UTC); CI GitHub xanh ở commit 692f98f. CI từng đỏ vì axe đọc màu giữa lúc chuyển (transition) — đã chờ animation xong trước khi quét.
- Repo GitHub đang public.

## Blocker

Q07/D05 (dữ liệu trẻ em). Q04 (chính sách học vụ, tài chính). Google OAuth, SMS (LMS-06).

## Tiếp theo

Trả lời B1–B7; làm 10 task ở mục 14 của báo cáo.

## Tài khoản demo theo yêu cầu người dùng (2026-12-16)

Bổ sung hỗ trợ demo F01/F02 (LMS-06/07/08/09), trạng thái REVIEW; không đổi trạng
thái phase. Đã chạy `npm run accounts:demo` trên database local futuretech: 12 tài
khoản email, một học viên code-only, cơ sở DEMO và liên kết phụ huynh giả.
Mật khẩu chỉ lưu trong file root `.env.demo-accounts.<id>.json` bị Git bỏ qua.
Đã kiểm chứng đủ 13 role, hash mật khẩu, yêu cầu đổi mật khẩu, liên kết phụ huynh,
chạy lại không tạo trùng/đổi User hoặc grants, chặn production và database remote:
exit 0. Build database/backend-core exit 0. UAT đăng nhập trình duyệt UNVERIFIED.

Validation demo accounts (2026-12-16): backend-core lint/typecheck exit 0; unit 223/223 passed; Prettier check (CLI, manifests, README) exit 0; git diff --check exit 0; credential file confirmed Git-ignored.
