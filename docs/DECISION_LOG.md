# Decision Log

## D-066 (2026-12-17, theo ủy quyền "làm luôn không cần hỏi lại")

- Tiêu chí DONE từ nay: mã đủ phạm vi PRD, có test tự động đạt cho hành vi server (luồng chính, quyền, phạm vi cơ sở) và cho màn hình (E2E hoặc component test). Chưa UAT vẫn có thể DONE; UAT ghi riêng. 26 mã DONE cũ giữ theo tiêu chí trước.
- E2E đọc `E2E_WEB_PORT` (mặc định 3000) thay cho sửa tạm spec mỗi lần cổng 3000 bận.

## D-065 (2026-12-17, PO ủy quyền: "tự làm hết, không cần hỏi lại")

Agent tự chốt các câu đang chờ PO. Tất cả là mặc định sửa được; PO muốn đổi thì ghi quyết định mới.

- **B1 buổi quá giờ chưa bấm "Bắt đầu":** giáo viên được bắt đầu muộn tới hết ngày hôm sau (bằng hạn điểm danh). Học vụ/quản lý cơ sở được hoàn thành buổi đã qua giờ còn ở trạng thái Dự kiến/Đã xác nhận nếu buổi đã có điểm danh; audit ghi `late: true`. Buổi đó tính vào chứng chỉ, báo cáo như mọi buổi hoàn thành.
- **B2b:** bỏ unique `leads.student_id` (migration chỉ đổi index, không xóa dữ liệu). Lead tái đăng ký trỏ thẳng hồ sơ cũ; lead cũ chỉ có liên kết trong sự kiện được điền bù.
- **B3 (thay phần doanh thu của D-057):** tiền thu ròng của mỗi hợp đồng tính cho người phụ trách lead nhập học gần nhất trước ngày lập hợp đồng; không có thì lead đầu tiên; học viên không qua lead thì không tính cho ai.
- **B4, B8:** CUSTOMER_CARE thêm `classes:read` (xem lịch lớp để trả lời phụ huynh); vẫn không xem lead, tiền. Phần còn lại giữ D-061.
- **B5, B13:** giữ D-062 (đã xác nhận): không quét mã độc.
- **B9, B14, B16, B19:** giữ D-061, D-062 và quyền `curriculum:author` như đang chạy.
- **B11 lương, hoa hồng; B15 KPI, JD:** agent không tự đặt con số tiền lương, hoa hồng. Hệ thống giữ chấm công, chỉ tiêu theo cơ sở và báo cáo tư vấn viên (lead, chuyển đổi, doanh thu theo B3). Tính lương làm ngoài hệ thống tới khi có bảng lương thật.
- **B17:** tư vấn viên không ghi danh vào lớp; học vụ ghi danh.
- **B18:** hồ sơ ứng tuyển tự xóa sau 365 ngày kể từ khi nộp (`APPLICATION_RETENTION_DAYS`, 0 = giữ). Worker chạy mỗi ngày.
- **Q04 bảo lưu:** tối đa 2 lần mỗi ghi danh, cần lý do. **Chuyển lớp** cùng khóa: hợp đồng, tiền giữ nguyên; khác khóa: cho nghỉ, hoàn theo chính sách, lập hợp đồng mới.
- **Q04 hoàn phí:** chưa học buổi nào: hoàn toàn bộ đã thu; học chưa tới nửa số buổi: hoàn phần đã thu vượt giá trị buổi đã học, trừ 10%; từ nửa khóa: không hoàn, chỉ bảo lưu. Buổi đã diễn ra tính là đã học dù vắng. Hệ thống chỉ gợi ý; quản lý vẫn tự ghi số tiền, có audit.
- **Q05 ưu đãi:** mỗi hợp đồng một ưu đãi, không cộng dồn (như đang chạy). Bảng giá thật do quản lý nhập.
- **Q07 dữ liệu trẻ em:**
  - Đăng ảnh, video có trẻ nhận ra được lên website, mạng xã hội cần đồng ý của phụ huynh đã xác minh (bật trên cổng phụ huynh) hoặc phiếu giấy do nhân viên ghi kèm số phiếu. Không có bản ghi = không đồng ý.
  - Tải ảnh lên thư viện website phải chọn trẻ có trong ảnh; chỉ chọn được trẻ đã đồng ý. Rút đồng ý thì ảnh tự gỡ khỏi website; đồng ý lại không tự đăng lại.
  - Ảnh trong báo cáo sau buổi chỉ gửi riêng gia đình của trẻ, không cần đồng ý này.
  - Lưu giữ: hồ sơ học viên và chứng từ tiền không tự xóa. Yêu cầu xóa, xuất dữ liệu của phụ huynh xử lý thủ công qua phiếu phản hồi.
  - Mã hóa: dùng mã hóa ổ đĩa/volume máy chủ và bản sao lưu đã mã hóa; không mã hóa từng trường trong ứng dụng.
  - **Cần luật sư rà soát** theo NĐ 13/2023 và Luật Bảo vệ dữ liệu cá nhân trước khi dùng dữ liệu thật; agent không xác nhận được tuân thủ pháp lý.
- Vẫn BLOCKED vì cần tài khoản, bên ngoài (không phải quyết định): B12, Q08, Q02, Q09, Google OAuth/SMS, GA4/Pixel, nội dung thương hiệu Q01/Q12.

## D-064 (2026-12-17, chờ xác nhận)

- Nhập .xlsx: giải nén thử từng mục trước khi đọc, tổng tối đa 40 MB, tối đa 500 mục, không nhận ZIP64. Không tin kích thước khai báo trong tệp.
- `npm audit` 22 moderate (`glob`, `minimatch` qua jest và `archiver` của exceljs): chấp nhận tạm. Jest chỉ chạy khi test; exceljs không gọi `glob` của archiver. Sửa cần ép major mới hoặc hạ exceljs, chờ duyệt.
- Chưa làm, chờ duyệt: CSP cho script (WEB-33) cần nonce mỗi request, làm website mất render tĩnh; dịch các cổng (WEB-26, P3) là khoảng 216 file giao diện, vượt D-060.

## D-063 (2026-12-17, chờ xác nhận)

- LMS-08: chỉ giáo viên chính của lớp và quản lý, học vụ của cơ sở cấp mã cho học viên đang học lớp đó; trợ giảng không; giáo viên không thu hồi được.
- WEB-15: lớp đã chọn ghi vào ghi chú lead; không giữ chỗ, không tự ghi danh.
- LMS-33: một mẫu chung toàn tổ chức, người có `curriculum:manage` sửa.

## D-059 (2026-12-17, đã xác nhận)

- CRM-02: đổi cơ sở thì chỉ chuyển khoản chưa thu đủ và hợp đồng còn hiệu lực có nợ (hoặc đang nháp); phiếu thu giữ cơ sở cũ. Hệ quả: doanh thu ký (contracted) của hợp đồng được chuyển tính sang cơ sở mới; tiền đã thu không đổi.
- WEB-10/LMS-30: kết quả công khai ẩn bớt tên trẻ ("Nguyễn V. A.").
- LMS-40: một chạm tạo yêu cầu chờ học vụ duyệt, không ghi danh.
- CRM-46: nhập Google Sheets bằng link CSV đã xuất bản; máy chủ chỉ gọi tới Google.

## D-060 (2026-12-17, chờ xác nhận)

- Đăng ký thi từ website đi qua form lead (chương trình "Cuộc thi: …"); học viên có tài khoản nộp bài trong cổng.
- Webhook gửi thêm `student.created`, `enrollment.created`, `payment.recorded` (chỉ mã). Bên nhận cũ sẽ thấy sự kiện mới.
- WEB-26: chỉ dịch trang đăng nhập và thông báo lỗi; nội dung trong các cổng vẫn tiếng Việt. Lỗi tiếng Anh chọn theo mã lỗi, mã chưa có câu riêng hiện tên mã.
- WEB-27: thêm token `--color-input` cho viền ô nhập.

## Đợt 14 (2026-12-17)

- Sao lưu mã hóa dùng `openssl enc` có sẵn, không thêm thư viện. Mã hóa và xóa bản cũ chỉ bật khi đặt biến môi trường; mặc định giữ hành vi cũ.

## D-054 (2026-12-17): quyết định tạm trong đợt 5–7, chờ xác nhận

Điểm lead là quy tắc cộng điểm công khai; học phí chỉ hiện công khai khi bật theo từng trang; mã lớp tạo yêu cầu thay vì ghi danh thẳng; webhook chỉ gửi mã lead, không gửi dữ liệu cá nhân; API mở dùng một loại key toàn quyền đọc khóa học, lịch và tạo lead.

## D-053 (2026-12-17): đợt triển khai tự động

Người dùng duyệt viết mã toàn bộ P1, P2, P3, Integration và bỏ qua kiểm thử, lint, typecheck, build. Đảo D-043 (làm thư viện media). Quyết định kỹ thuật tạm, chờ xác nhận: một bảng `site_blocks` cho mọi nội dung giới thiệu; ảnh công khai đi qua API và chỉ khi khối đang hiển thị; tên trên trang tra cứu chứng chỉ được viết tắt; PWA không có service worker để không lưu dữ liệu trẻ trên máy; nhắc lịch chạy `setInterval` trong worker, chống trùng bằng `dedupeKey`.

Trạng thái: **Đã xác nhận** (người dùng chốt) · **Chờ xác nhận** (đã áp dụng ở mức đảo ngược được) · **Mở** (chưa quyết).

## D-001 — Stack và package manager

- Ngày: 2026-12-15 · Trạng thái: **Đã xác nhận** (master prompt, ADR-009).
- Bối cảnh: bootstrap. Phương án: theo architecture §2 / khác.
- Chọn: theo architecture; chỉ npm. Lý do: người dùng chốt. Ảnh hưởng: toàn dự án.

## D-002 — Phiên bản pin khi bootstrap (giải quyết D08)

- 2026-12-15 · **Chờ xác nhận**
- Node 26.13.0 (LTS), npm 11.20.0, TypeScript 6.0.3, Next 16.5.1, React 19.3.1, Tailwind 4.3.5, NestJS 12.6.3, Prisma 7.10.1, BullMQ 6.7.14, ioredis 6.2.0, Turbo 2.11.14, ESLint 10.17.0, Jest 30.5.2, Vitest 5.1.2, Playwright 1.66.0. Bản chính xác nằm trong `package-lock.json`.
- Không chọn TypeScript 7: `typescript-eslint` và `@nestjs/swagger` chưa hỗ trợ.
- Không chọn Prisma 8: tag `latest` trên npm đang là release candidate (8.0.0-rc.43).
- Ảnh hưởng: nâng cấp các bản trên cần chạy lại toàn bộ gate.

## D-003 — NestJS 12 (ESM) chạy test bằng Jest

- 2026-12-15 · **Chờ xác nhận**
- Phương án: (a) NestJS 11 CommonJS + Jest ổn định; (b) NestJS 12 + Jest `--experimental-vm-modules`; (c) NestJS 12 + Vitest (trái architecture).
- Chọn (b): giữ Jest như architecture, không khởi đầu trên major cũ. Rủi ro: cờ Node còn experimental. Nếu gây lỗi, chuyển (c) và cập nhật architecture qua phê duyệt.

## D-004 — SeaweedFS làm object storage local

- 2026-12-15 · **Chờ xác nhận**
- Phương án: MinIO (bản community ngừng phát hành image), SeaweedFS (Apache-2.0), Garage (AGPL).
- Chọn SeaweedFS `4.57`, chỉ dùng qua S3 API nên đổi provider không sửa code. Production chưa chọn (D06).

## D-005 — Port PostgreSQL local 5433

- 2026-12-15 · Đã áp dụng. Máy dev đã có tiến trình chiếm 5432. Đổi bằng `POSTGRES_PORT` và `DATABASE_URL`.

## D-006 — Contract API viết bằng Zod, chưa sinh client từ OpenAPI

- 2026-12-15 · **Chờ xác nhận**
- ADR-004 muốn client sinh tự động. `openapi-typescript` 7.13 yêu cầu TypeScript `^5`, xung đột D-002.
- Tạm: `packages/contracts` viết schema tay, web validate response lúc chạy, API test kiểm tra theo cùng schema. Xem lại ở F01-03 khi có endpoint nghiệp vụ. Chưa có bước kiểm tra tương thích OpenAPI trong CI.

## D-007 — Chưa cài thư viện chưa dùng

- 2026-12-15 · Đã áp dụng. Zustand, React Hook Form, `class-validator` sẽ thêm ở F01 (form, DTO đầu tiên). `packages/test-utils` chưa tạo vì chưa có gì dùng chung. UI theo mẫu shadcn viết trong `packages/ui`, không chạy CLI.

## D-008 — Override `effect` 3.22.6

- 2026-12-15 · Đã áp dụng; audit runtime 0, migrate/generate chạy được.
- Prisma CLI 7.10.1 pin `effect` 3.20.0 có advisory GHSA-7589-6fvf-x4pw (ReDoS). Bỏ override khi Prisma nâng bản.

## D-009 — Chính sách install script

- 2026-12-15 · Đã áp dụng. Cho phép: `prisma`, `@prisma/engines`, `@swc/core`. Từ chối: `@scarf/scarf` (telemetry), `@parcel/watcher`, `msgpackr-extract` (có fallback/prebuilt).

## D-010 — Thực thi trên repo hiện tại; commit trên `feat/F00-bootstrap`

- 2026-12-15 · **Đã xác nhận** (người dùng cho phép commit nhánh mới và push). Trước đó làm trên `main`, không commit. PROJECT_STATUS đóng vai trò sổ tiến độ.

## D-011 — `NODE_ENV` bắt buộc

- 2026-12-15 · Đã áp dụng (sau review). Không mặc định `development` để deployment quên biến không bật Swagger hoặc nhận secret mẫu.

## D-012 — Tài khoản do quản trị cấp

- 2026-12-15 · **Đã xác nhận**. Phương án: quản trị cấp / tự đăng ký. Chọn quản trị cấp: từ chối mặc định khi Q07 chưa chốt. Ảnh hưởng: LMS-06 chưa có "đăng ký".

## D-013 — F01 chỉ đăng nhập bằng mật khẩu

- 2026-12-15 · **Đã xác nhận**. Email hoặc SĐT + mật khẩu. Google và OTP **BLOCKED** (thiếu OAuth credential, nhà cung cấp SMS).

## D-014 — TOTP bắt buộc cho Giám đốc, Admin, Kế toán

- 2026-12-15 · **Đã xác nhận**. Kèm 10 mã khôi phục dùng một lần.

## D-015 — Commit và push trên `feat/F01-identity`

- 2026-12-15 · **Đã xác nhận**. Không merge, không mở PR.

## D-016 — Ma trận quyền và ngưỡng bảo mật F01

- 2026-12-15 · **Đã xác nhận** (2026-12-15). Bảng đầy đủ tại `superpowers/plans/2026-12-15-f01-identity.md`: chỉ ADMIN quản lý tài khoản/cơ sở; DIRECTOR đọc; BRANCH_MANAGER đọc trong cơ sở; mật khẩu 12–128; phiên idle 60 phút, tối đa 12 giờ; 5 lần sai/15 phút theo tài khoản+IP, 20 theo tài khoản; 20 lần thử MFA/ngày; 300 request/phút/IP.

## D-017 — Phiên đăng nhập lưu PostgreSQL

- 2026-12-15 · **Chờ xác nhận**. Architecture ghi Redis cho queue/cache/session; PRD có entity Session. Chọn PostgreSQL để thu hồi phiên cùng transaction với thay đổi tài khoản.

## D-018 — Mật mã dùng `node:crypto`

- 2026-12-15 · **Chờ xác nhận**. Argon2id của Node (19 MiB, 2 lượt), AES-256-GCM cho TOTP secret, TOTP tự viết và kiểm theo vector RFC 6238. Không thêm thư viện.

## D-019 — Địa chỉ client và reverse proxy

- 2026-12-15 · **Chờ xác nhận**. Proxy của Next.js chuyển nguyên `X-Forwarded-For` từ client, nên API mặc định không tin header này (`TRUST_PROXY_HOPS=0`). Production: Nginx đưa `/api` thẳng tới API và ghi đè header; API từ chối khởi động production nếu chưa khai báo proxy.

## D-020 — Khóa tạm theo tài khoản có thể bị lợi dụng

- 2026-12-15 · **Đã xác nhận: giữ** (2026-12-15). Người biết email có thể gửi 20 lần sai để khóa 15 phút, lặp lại được. Phương án: giữ / CAPTCHA / bỏ giới hạn theo tài khoản và chỉ cảnh báo. Đề xuất: giữ đến khi có CAPTCHA ở F04.

## D-021 — Use case dùng Prisma trực tiếp

- 2026-12-15 · **Chờ xác nhận**. `backend-core/identity` không có repository port (CRUD đơn giản, architecture §4.1 cho phép gộp). Domain vẫn thuần.

## D-022 — Hai false positive của secret scan

- 2026-12-15 · Đã áp dụng. `.gitleaksignore` ghim theo commit/file/dòng: key mẫu local và seed RFC 6238.

## D-023 — Phạm vi hồ sơ học viên theo cơ sở chính

- 2026-12-15 · **Đã xác nhận**. Tư vấn, Học vụ, Quản lý cơ sở quản lý học viên cơ sở mình; Admin tất cả; Giám đốc chỉ đọc. F06 mở rộng theo ghi danh.

## D-024 — Nhân viên xác minh liên kết phụ huynh

- 2026-12-15 · **Đã xác nhận**. Đối chiếu trực tiếp, rồi cấp tài khoản chỉ có vai trò phụ huynh.

## D-025 — Học viên đăng nhập bằng QR/mã dùng một lần

- 2026-12-15 · **Đã xác nhận**. Hết hạn 10 phút, thu hồi được, không chứa thông tin cá nhân.

## D-026 — Chi tiết F02

- 2026-12-15 · **Chờ xác nhận**. Bảng tại `superpowers/plans/2026-12-15-f02-people.md`: trường hồ sơ, một phụ huynh một số điện thoại, phiên học viên 2 giờ, tài khoản sẵn có chỉ Admin gắn vai trò phụ huynh.

## D-027 — Phụ huynh có con ở nhiều cơ sở và đổi số điện thoại

- 2026-12-15 · **Đã xác nhận** (2026-12-15) (áp dụng sau security review, đổi hành vi nghiệp vụ).
- Nhân viên chỉ cấp tài khoản khi đã tự xác minh trên học viên cơ sở mình. Gia đình có con ở cơ sở khác: chỉ Admin cấp tài khoản và sửa hồ sơ phụ huynh.
- Dùng lại hồ sơ theo số điện thoại với tên khác, và gắn vai trò phụ huynh vào tài khoản sẵn có, đều phải xác nhận.
- Đổi số điện thoại hoặc email: phải xác minh lại; tài khoản phụ huynh cũ bị khóa.
- Hồ sơ phụ huynh dùng chung bị ẩn tên cho đến khi cơ sở xác minh.

## D-028 — Soạn và duyệt học liệu

- 2026-12-15 · **Đã xác nhận**. Giáo viên soạn nháp và gửi duyệt; Học vụ hoặc Admin công bố, không tự duyệt bài của mình.

## D-029 — Giáo viên chỉ đọc khóa được gán

- 2026-12-15 · **Đã xác nhận**. F06 siết thêm theo lớp và buổi dạy.

## D-030 — Hoãn SCORM/H5P; tệp tối đa 200 MB

- 2026-12-15 · **Đã xác nhận**. SCORM/H5P **BLOCKED** chờ miền riêng.

## D-031 — Chi tiết F05

- 2026-12-15 · **Đã xác nhận** (2026-12-15). Bảng tại `superpowers/plans/2026-12-15-f05-curriculum.md`. Chưa có quét mã độc. CORS của storage khóa về `APP_ORIGIN`. Sau review: Học vụ bỏ được bản chưa công bố; tối đa 10 tệp tải dở mỗi người, hết hạn sau 1 giờ.

## D-032 — Ghi danh: sĩ số cứng, tuổi và tiên quyết chỉ cảnh báo

- 2026-12-15 · **Đã xác nhận**. Việc bỏ qua cảnh báo được ghi lại. Q04 (điều kiện ghi danh) vẫn mở cho phần còn lại.

## D-033 — Bảo lưu, chuyển lớp, học bù chỉ ghi nhận

- 2026-12-15 · **Đã xác nhận**. Không tự cộng/trừ số buổi, không hoàn phí: chờ chính sách Q04 và F07.

## D-034 — Giáo viên sửa điểm danh đến hết ngày hôm sau

- 2026-12-15 · **Đã xác nhận**. Sau đó chỉ Học vụ/Admin, có lý do; mọi lần đổi lưu lịch sử.

## D-035 — Chi tiết F06

- 2026-12-15 · **Đã xác nhận** (2026-12-15). Bảng tại `superpowers/plans/2026-12-15-f06-academic.md`: quyền, giữ chỗ khi bảo lưu, ràng buộc loại trừ trong database, quyền giáo viên theo phân công lớp. Nhắc lịch qua Zalo/email/Google Calendar chưa làm (chưa có tích hợp).

## D-036 — Khung giờ mở học liệu của giáo viên

- 2026-12-15 · **Đã xác nhận** (trả lời một phần Q06): xem từ 7 ngày trước đến 1 ngày sau buổi; dạy từ 1 giờ trước đến hết ngày. Không tải offline.

## D-037 — Học vụ gắn bài vào buổi

- 2026-12-15 · **Đã xác nhận**. Có nút gắn theo thứ tự; giáo viên chỉ xem và dạy.

## D-038 — Link ngoài: Admin duyệt tên miền, mặc định chặn

- 2026-12-15 · **Đã xác nhận**. INT-08 vẫn mở: chưa biết phần mềm cụ thể, SSO và ghi nhận học viên truy cập chờ thông tin.

## D-039 — Chi tiết F08

- 2026-12-15 · **Đã xác nhận** (người dùng, 2026-12-15). Bảng tại `superpowers/plans/2026-12-15-f08-teaching.md`: ghim phiên bản khi buổi bắt đầu, trình chiếu dựng ở trình duyệt, tiến độ và ghi chú riêng của giáo viên, bảng điều khiển chỉ hiện dữ liệu đã có.
- Sau security review: phiên bản được ghim ngay khi giáo viên lưu tiến độ đầu tiên (không chờ bấm bắt đầu); chỉ giáo viên chính của buổi ghi tiến độ và ghi chú, trợ giảng chỉ xem.
- Không sửa, ghi nhận: server vẫn trả URL của link chưa duyệt kèm `allowed:false` (UI cần tên miền để báo lỗi; link luôn mở ở trình duyệt người dùng, allowlist là chốt UI); `totalSlides` do client gửi (chỉ ảnh hưởng tiến độ của chính giáo viên); chưa giới hạn tốc độ riêng cho lưu tiến độ; gắn bài chưa khóa dòng buổi khi đua với bắt đầu/hoàn thành (trigger database giữ bất biến, lỗi hiện là 500 thay vì 409).

## D-040 — Quyết định F03 (CRM tuyển sinh)

- 2026-12-15 · **Đã xác nhận** (người dùng): phân lead round-robin trong cơ sở, không có hàng chờ xác nhận (GAP-06 chưa dùng); chống trùng theo SĐT/email chuẩn hóa, cảnh báo và người dùng gộp tay; kênh F03 gồm form web công khai, nhập tay, import CSV (Facebook/Zalo/TikTok BLOCKED, Q08/INT-03/04/05); học thử + điểm danh + kết quả, việc cần làm trong ứng dụng; không chấm điểm lead (CRM-07), không test đầu vào (GAP-01).

## D-041 — Chi tiết F03

- 2026-12-15 · **Đã xác nhận** (người dùng, 2026-12-16). Bảng tại `superpowers/plans/2026-12-15-f03-crm.md`: quyền `leads:read|work|assign` (tuyển sinh thấy cả hàng lead của cơ sở, quản lý cơ sở được giao lại và gộp), bước kanban cố định (tùy chỉnh bước để sau), chi phí mỗi lead chưa làm (chưa có dữ liệu chi phí), bàn giao CSKH chỉ ghi sự kiện (chưa có vai trò CSKH dùng lead).

- Sau security review F03: gộp lead và nhập CSV khóa theo thứ tự; nhập CSV có thời hạn giao dịch 120 giây; form công khai không phân biệt mã cơ sở đúng/sai, mỗi lead chỉ nhận 1 dòng "gửi lại" mỗi ngày và bỏ ghi chú tự do; nhập học hỏi lại khi SĐT đã có phụ huynh tên khác; đổi SĐT/email kiểm tra trùng; chuyển TRIAL_BOOKED → CONTACTED hủy lịch học thử; việc cần làm chỉ hiện cho người còn thuộc cơ sở đó.
- Không sửa, ghi nhận: gộp hai lần liên tiếp chỉ hiện lịch sử một cấp; mỗi lần gửi form công khai ghi một dòng audit (chưa lấy mẫu); lịch học thử chuyển theo lead gộp có thể lệch bước.

## D-042 — Quyết định F04 (Website và CMS)

- 2026-12-16 · **Đã xác nhận** (người dùng): thương hiệu cấu hình được, mặc định "FutureTech" (Q01 còn mở); phạm vi gồm trang cơ bản, khóa học, lịch khai giảng, liên hệ, form tư vấn vào CRM, tin tức, menu/footer/cấu hình, SEO cơ bản (thư viện ảnh/video, cảm nhận, chat, popup để sau); tracking chỉ nạp khi có ID và người dùng đồng ý cookie, INT-09 BLOCKED tới khi có tài khoản; EDITOR/MARKETING soạn, ADMIN đăng.
- 2026-12-16 · Người dùng yêu cầu "tự tạo phiên mới và làm tiếp": agent không mở được phiên mới nên làm tiếp trong phiên này; D-041 (F03) vẫn **chờ xác nhận**.

## D-043 — Chi tiết F04

- 2026-12-16 · **Đã xác nhận** (người dùng, 2026-12-16). Bảng tại `superpowers/plans/2026-12-16-f04-website.md`: quyền `cms:read|author|publish`; trang khóa học là trang CMS gắn với khóa ở F05 (chỉ trang đã đăng mới hiện); bản nháp tách khỏi bản đăng; chưa thư viện media/ảnh (WEB-29), nội dung chỉ chữ có định dạng; lịch khai giảng lấy từ lớp đang mở, không hiện giáo viên hay học viên.

- Sau security review F04: website gửi địa chỉ khách khi đọc API (cần `TRUST_PROXY_HOPS` ≥ 1 ở production để giới hạn tốc độ theo khách thay vì theo máy chủ web); HTML công khai được lọc lại khi đọc; đăng/gỡ và lưu cấu hình lần đầu chống ghi đè đồng thời; có nút "Cài đặt cookie" để đổi lựa chọn; sitemap chỉ ánh xạ `home` cho trang loại PAGE.
- Không sửa, ghi nhận: chưa có Content-Security-Policy (cần kế hoạch nonce cho script theo dõi); chưa kiểm thử tự động việc chuyển địa chỉ khách; sitemap cắt ở 2000 trang; xóa `app/loading.tsx` gốc để trang không tồn tại trả 404 thật.

## D-044 — Quyết định F09 (Bài tập, đánh giá, chứng chỉ)

- 2026-12-16 · **Đã xác nhận** (người dùng, 2026-12-16). Người dùng chọn làm F09 tiếp (2026-12-16); các quy tắc ở `superpowers/plans/2026-12-16-f09-assessment.md` là đề xuất vì Q10 mở: 4 loại câu hỏi (trắc nghiệm, đúng/sai, điền khuyết, tự luận), bài nộp bằng chữ và liên kết HTTPS (chưa tải tệp), rubric mẫu 4 tiêu chí, nộp muộn được nhận và gắn cờ, điểm riêng tư tới khi công bố, chứng chỉ khi chuyên cần ≥ 80 % và điểm trung bình ≥ 50 %. Chưa làm: kéo thả, mã code, cuộc thi, huy hiệu, kiểm tra chứng chỉ công khai.

## D-045 — Quyết định F10 (Cổng phụ huynh và thông báo)

- 2026-12-16 · **Đã xác nhận** (2026-12-16). Người dùng chọn làm F10 (2026-12-16). Q08 mở nên chỉ làm kênh trong ứng dụng; email/Zalo/SMS chưa làm và màn hình nói rõ như vậy. Bảng tại `superpowers/plans/2026-12-16-f10-notifications.md`: người nhận là tài khoản học viên và phụ huynh có liên kết đã xác minh; một thông báo mỗi người mỗi sự kiện; báo cáo sau buổi do giáo viên chính, giáo viên của buổi hoặc giáo vụ viết; thông báo lớp chỉ gửi trong một lớp. Chưa làm: nhắn tin giáo viên–phụ huynh, ảnh/video, gửi hàng loạt ngoài lớp, nhắc lịch.

## D-046 — Quyết định F11 (Migration và liên thông)

- 2026-12-16 · **Đã xác nhận** (2026-12-16). Người dùng chọn làm F11. Q02 (Critical) chưa có trả lời, không có export hay API PSE ONE, F07 chưa làm. Vì vậy chỉ làm phần độc lập với PSE: nhập học viên và phụ huynh từ CSV theo mẫu của FutureTech (chạy thử, lỗi theo dòng, chạy lại không trùng qua `ExternalId`), xuất học viên CSV, báo cáo tiến độ học tập (LMS-43). Không đoán cột của PSE; người dùng đổi file PSE sang mẫu. Chưa làm: nhập lớp và công nợ (cần F07), đồng bộ hai chiều và webhook (LMS-48, CRM-46 phần API mở), đối soát công nợ. Chi tiết tại `superpowers/plans/2026-12-16-f11-migration.md`.

## D-047 — Quyết định F12 (Báo cáo và pilot P1)

- 2026-12-16 · **Đã xác nhận** (2026-12-16). Người dùng chọn làm F12. F07 chưa làm, chưa có chi phí chiến dịch, Q11 và công thức KPI chưa chốt. Chỉ làm CRM-38/39/40 từ dữ liệu đã có (lead, lớp, ghi danh); doanh thu, chi phí/lead và CAC hiển thị "chưa có dữ liệu"/N/A thay vì 0. CRM-41 BLOCKED (F07). Quyền mới `reports:read` (ADMIN, DIRECTOR, BRANCH_MANAGER, MARKETING). Định nghĩa KPI ở `superpowers/plans/2026-12-16-f12-reporting.md` là đề xuất, cần xác nhận. Pilot/UAT thật chưa làm.

## D-048 — Quyết định F07 (Học phí và hợp đồng)

- 2026-12-16 · **Đã xác nhận** (2026-12-16). Người dùng chọn làm F07. Q04/Q05 chưa trả lời nên bảng giá và ưu đãi là dữ liệu kế toán nhập, ưu đãi chọn tay, không có quy tắc tự áp; hoàn phí do ADMIN/BRANCH_MANAGER ghi kèm lý do (chính sách phê duyệt TBD); không khóa học vì nợ. Tiền là số nguyên VND. Phiếu thu bất biến, thu lặp chặn bằng khóa idempotency. Quyền mới `finance:read`, `finance:manage`, `finance:refund`. Chưa làm: combo, hóa đơn điện tử, thanh toán online, ký số, nhắc nợ qua kênh ngoài, cổng phụ huynh xem học phí. Chi tiết tại `superpowers/plans/2026-12-16-f07-billing.md`. Người xác nhận cần kiểm tra lại các giả định này khi Q04/Q05 có trả lời.

## D-049 — Siết quy tắc F07 sau security review

- 2026-12-16 · **Đề xuất, chờ xác nhận.** (1) Ngày phiếu thu do server ghi, bỏ trường `receivedAt` khỏi API: không cho ghi lùi ngày. (2) Không đổi khóa học của một gói giá, muốn đổi thì tạo gói mới. (3) Không xác nhận hợp đồng nháp của ghi danh đã nghỉ hoặc chuyển lớp.

## Mâu thuẫn / lệch giữa tài liệu (chưa sửa tài liệu nguồn)

| ID   | Nội dung                                                                        | Ảnh hưởng           | Đề xuất                                                |
| ---- | ------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------ |
| C-01 | Plan §10 gán LMS-43 (báo cáo tiến độ) vào F11 (migration); F12 mới là reporting | Trung bình, F11/F12 | Chuyển DEV-LMS-43 sang F12 khi PO duyệt                |
| C-02 | Sơ đồ §3 chỉ có F03→F04, phần chữ F04 phụ thuộc F01, F03, F05                   | Thấp                | Theo phần chữ: làm F05 trước F04                       |
| C-03 | Master prompt yêu cầu `docs/DECISION_LOG.md`; architecture §4 có `docs/adr/`    | Thấp                | Dùng một Decision Log; tạo `docs/adr/` khi cần ADR dài |
| C-04 | CRM-17 (gửi SMS/Zalo/email) là P1 nhưng tích hợp INT-04/13 phase TBD, Q08 mở    | Cao, F10            | PO chốt provider trước F10                             |

## Câu hỏi mở từ PRD chặn các phase sau

Q07/D05 (chính sách trẻ em: chặn dữ liệu thật từ F01), Q02 (PSE: F11), Q04/Q05 (F06/F07), Q06 (F05/F08). Chưa câu nào chặn F00.

## D-050 — Bỏ xác thực hai bước

- 2026-12-17 · **Đã xác nhận** (người dùng yêu cầu). Thay D-014: mọi tài khoản đăng nhập chỉ bằng mật khẩu. Giữ cột và bảng MFA trong database. PRD NFR-03 (MFA cho quyền cao) hiện **không đạt**; PRD và Architecture không sửa.

## D-051 — "Học viên cần hỗ trợ" trên bảng giáo viên

- 2026-12-17 · **Chờ xác nhận**. Vắng từ 2 buổi trong 30 ngày ở lớp mình dạy.

## D-052 — Ghép hồ sơ khi nhập học từ lead

- 2026-12-17 · **Chờ xác nhận**. Nhân viên chọn hồ sơ; server từ chối tạo mới khi trùng họ tên + ngày sinh nếu chưa xác nhận; không tự ghép; chỉ cùng cơ sở. Giữ unique index `leads.student_id`: lead thứ hai của một học viên lưu liên kết trong sự kiện `ENROLLED`.

## D-053 — Buổi bổ sung và buổi quá giờ

- 2026-12-17 · **Chờ xác nhận**. Buổi bổ sung chỉ ở tương lai, không đổi học phí hay số buổi đã mua. Không đổi quy tắc giờ bắt đầu buổi (câu hỏi B1).

## D-054 — Đợt triển khai không kiểm thử

- 2026-12-17 · **Đã xác nhận** (người dùng). Không viết, không chạy test/lint/typecheck/build; Quality Gate giữ nguyên, mã mới ở trạng thái UNVERIFIED.

## D-055 — Khung giờ học thử, điểm theo chương

- 2026-12-17 · **Chờ xác nhận**. Đăng ký từ website giữ chỗ nhưng không đổi bước lead; nhân viên xác nhận. Gửi lại từ liên hệ đã có chỉ ghi sự kiện, không đổi chỗ đã giữ. Điểm theo chương = tổng điểm đạt / tổng điểm tối đa, không trọng số.

## D-056 — Quyết định kỹ thuật đợt 9

- 2026-12-17 · **Chờ xác nhận**.
- Nhắn tin theo học viên: giáo viên chính của lớp đang học hoặc học vụ cơ sở viết cho phụ huynh đã xác minh; tài khoản học viên không thấy.
- Luật phân lead chỉ thu hẹp vòng chia; không khớp thì chia như cũ.
- ROI chỉ hiện cho người có `finance:read` toàn hệ thống.
- Câu viết mã do giáo viên chấm; hệ thống không chạy mã.
- Liên kết lớp trực tuyến dùng chung danh sách tên miền được duyệt của học liệu.
- Service worker chỉ lưu trang báo mất mạng.

## D-057 (2026-12-17, chờ xác nhận)

Ngưỡng cảnh báo học tập: điểm trung bình bài đã công bố dưới 50% trong 30 ngày, hoặc bỏ 2 bài đã quá hạn. Khảo sát hài lòng (180 ngày) tính cho mọi giáo viên của học viên đó. Doanh thu tư vấn viên là tiền thu ròng trong kỳ từ học viên có lead do người đó phụ trách.

## D-058 (2026-12-17, chờ xác nhận)

Song ngữ chỉ cho website công khai; ngôn ngữ lưu bằng cookie, không tách URL (công cụ tìm kiếm chỉ thấy bản tiếng Việt). Bản dịch là trang `en-<slug>`; thiếu bản dịch thì hiện tiếng Việt. Thời gian học lấy theo lịch buổi có mặt, không đo thời gian tự học.

## D-061 (2026-12-17, người dùng chọn "dùng mặc định, sửa sau")

CUSTOMER_CARE: `branches:read`, `students:read`, `support:work` (B4, B8). Hạn khiếu nại 48 giờ (B19). Điểm tổng kết 30/70 (Q10). Chứng chỉ tự cấp khi hoàn thành ghi danh và đạt ngưỡng mặc định. Pipeline chỉ ẩn cột trống. Hoàn phí, bảo lưu ghi tay như hiện có. Không xếp hạng trẻ.

## D-062 (2026-12-17, đã xác nhận)

Nhận tệp học viên và ảnh, video lớp học: PDF, ảnh, MP4, SB3, tối đa 50 MB, 10 tệp mỗi mục, không quét mã độc (B5, B13). Thêm `exceljs`, `web-push`, `qrcode`. reCAPTCHA cho qua khi Google không phản hồi để không mất lead. Đồng ý đăng ảnh trẻ (B10, Q07) vẫn mở.

## D-064 (2026-12-17, chờ xác nhận)

`overrides` ép `exceljs` dùng `unzipper` ^0.12.5 và `uuid` ^11.1.1 (bản đã vá) thay vì hạ `exceljs` như `npm audit fix --force` đề nghị. Webhook chỉ gửi sự kiện cũ hơn 60 giây, để giao dịch đang mở kịp commit trước khi con trỏ đi qua; giao dịch kéo dài hơn 60 giây vẫn có thể bị sót.

## D-066 (2026-12-17, agent quyết theo ủy quyền "tự làm hết" của PO, chờ xác nhận)

Người soạn nội dung website chỉ có quyền ở một cơ sở thì chỉ tìm và gắn vào ảnh trẻ của cơ sở đó; người soạn toàn hệ thống không đổi (nguyên tắc deny by default, AGENTS.md). Ngày "hôm nay" ở mọi truy vấn cột ngày (`@db.Date`) lấy theo giờ Việt Nam qua `vn-day.ts`. Webhook từ chối mọi địa chỉ IPv6 bắt đầu bằng `::`.
