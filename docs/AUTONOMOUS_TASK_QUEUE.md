# Hàng đợi triển khai tự động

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

## Đợt 9 (IMPLEMENTED, UNVERIFIED)

| Mã             | Đã viết                                                                     | Còn thiếu                     |
| -------------- | --------------------------------------------------------------------------- | ----------------------------- |
| CRM-21         | Hộp thông báo cho nhân viên, giáo viên; báo khi được giao lead, việc        | Email (Q08)                   |
| CRM-11         | Nhắc tư vấn viên lịch học thử trong 24 giờ                                  | Nhắc phụ huynh qua email/Zalo |
| CRM-05         | Luật phân lead theo nguồn, chương trình                                     | —                             |
| CRM-36         | Doanh thu đã thu và ROI theo chiến dịch (cần quyền tài chính toàn hệ thống) | —                             |
| LMS-29, 35     | Nhắn tin giáo viên–phụ huynh, nhận xét định kỳ                              | Email, Zalo; trọng số (Q10)   |
| LMS-26         | Câu viết mã, giáo viên chấm, không chạy mã                                  | —                             |
| LMS-17         | Liên kết lớp trực tuyến (tên miền đã duyệt)                                 | Tạo phòng Zoom/Meet tự động   |
| LMS-18         | Xuất lịch học `.ics`                                                        | Email, Zalo                   |
| LMS-33         | Bản in chứng chỉ                                                            | Mẫu tùy biến, mã QR, tự cấp   |
| LMS-43         | Lọc báo cáo tiến độ theo khóa                                               | Thời gian học                 |
| LMS-46, CRM-45 | Trang ngoại tuyến (service worker, không lưu dữ liệu cá nhân)               | Push (B14)                    |
| WEB-03         | Bộ lọc khóa học áp trên toàn bộ danh mục                                    | Trang riêng từng mảng         |
| WEB-07         | Nhúng video YouTube trong khối nội dung                                     | Album                         |
| WEB-22         | TikTok Pixel, mã xác minh Search Console                                    | Tài khoản thật                |
| WEB-29         | Thu nhỏ ảnh JPEG/PNG trước khi tải                                          | Phân thư mục                  |
| WEB-33         | CSP cơ bản, HSTS, Permissions-Policy                                        | CSP cho script, TLS, sao lưu  |

Thêm sau: WEB-11 (form ứng tuyển, xử lý ở trang Nhân sự), CRM-22 (hạn xử lý do nhân viên đặt, đánh dấu quá hạn). Migration `20261218020000_applications_ticket_due`; API `POST public/job-applications`, `GET job-applications`, `POST job-applications/:id/handled`.

Đợt 9b: LMS-39 (lịch sử giao dịch cho phụ huynh), LMS-10 (khóa đã hoàn thành), CRM-20 (chúc sinh nhật), CRM-23 (mời khảo sát khi xong khóa), WEB-02 (trang `/about`).

Sửa lỗi: thẻ ghi danh trên lead không còn hiện lỗi cho vai trò thiếu `students:read`.

### Còn làm được, chưa viết

WEB-04 (lộ trình, giáo viên và FAQ riêng từng khóa), WEB-15 (thông tin học viên đầy đủ khi đăng ký), WEB-19 (popup theo trang), WEB-26 (đa ngôn ngữ), CRM-15 (đính kèm hợp đồng, biên nhận, học viên), CRM-20 (kịch bản học thử, tái đăng ký), CRM-32 (bảo trì, kiểm kê), CRM-33 (hợp đồng, chứng chỉ, lịch dạy của nhân viên), LMS-15 (hướng dẫn lắp ráp từng bước), LMS-44 (tín hiệu điểm thấp, không hoạt động; cần ngưỡng), LMS-45 (điểm hài lòng theo giáo viên).

## Đã viết trong đợt này (IMPLEMENTED, UNVERIFIED)

| Mã                             | Nội dung                                                                                                   | Còn thiếu                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| WEB-07, 08, 09, 10, 11, 19, 29 | Khối nội dung (banner, thông báo, ảnh, cảm nhận, sản phẩm, sự kiện, tuyển dụng, đối tác) và thư viện media | Nội dung, ảnh thật (Q01/Q12, Q07)  |
| WEB-12                         | Địa chỉ, chỉ đường từng cơ sở                                                                              | Nút Messenger                      |
| WEB-17                         | Trang `lp-…` có form đăng ký                                                                               | Đặt lịch học thử theo giờ (WEB-14) |
| WEB-23                         | Đăng ký bản tin                                                                                            | Gửi email (Q08)                    |
| WEB-27                         | Sáng/tối                                                                                                   | Rà soát truy cập                   |
| WEB-32, CRM-46                 | Xuất CSV lead                                                                                              | API mở, webhook                    |
| LMS-10, 31                     | Hồ sơ năng lực, điểm, huy hiệu                                                                             | Bảng xếp hạng (chờ Q07)            |
| LMS-21, 41                     | Học viên mở học liệu, ghi truy cập                                                                         | SSO                                |
| LMS-34                         | Tra cứu chứng chỉ công khai                                                                                | —                                  |
| LMS-36                         | Hỏi đáp theo lớp, ẩn bài                                                                                   | Thông báo trả lời                  |
| LMS-38, 39, 40                 | Phụ huynh xem điểm danh, bài dự án, học phí; đăng ký học tiếp                                              | Thanh toán online (Q09)            |
| LMS-42                         | Sao chép khóa học                                                                                          | Chia sẻ giáo án giữa lớp           |
| LMS-44, 45                     | Báo cáo nguy cơ bỏ học, chất lượng giáo viên                                                               | Công thức chính thức               |
| LMS-46, CRM-45                 | Cài như ứng dụng (manifest)                                                                                | Offline, push                      |
| LMS-18, CRM-05, 11, 21, 26     | Nhắc lịch học, nợ, việc quá hạn, lead tồn (worker, trong ứng dụng)                                         | Email, Zalo (Q08)                  |
| CRM-22, 23                     | Khiếu nại, khảo sát hài lòng                                                                               | NPS                                |
| CRM-32                         | Kho học cụ, mượn trả                                                                                       | —                                  |
| CRM-33, 34                     | Hồ sơ nhân sự, chấm công, duyệt                                                                            | Lương, hoa hồng (chính sách)       |
| CRM-36, 08, 40                 | Chiến dịch, chi phí, chi phí/lead, CAC                                                                     | —                                  |

## Đợt 5–7 (IMPLEMENTED, UNVERIFIED)

| Mã             | Đã viết                                    | Còn thiếu                                |
| -------------- | ------------------------------------------ | ---------------------------------------- |
| CRM-02         | Lịch sử chuyển cơ sở                       | Chuyển công nợ, hợp đồng                 |
| CRM-07         | Chấm điểm lead theo quy tắc                | Công thức được duyệt                     |
| CRM-09         | Kéo thả pipeline                           | Tùy chỉnh bước                           |
| CRM-13         | Dòng học phí, phản hồi                     | Lịch học                                 |
| CRM-14         | Phân khúc tuổi, chương trình, khu vực, thẻ | Theo giá trị                             |
| CRM-15         | Tệp đính kèm lead                          | Quét mã độc                              |
| CRM-20         | Quy tắc tự giao việc                       | Kịch bản gửi tin (Q08)                   |
| CRM-25         | Gợi ý ưu đãi anh chị em, đóng sớm          | Combo, tự áp dụng                        |
| CRM-27         | Xuất phiếu thu CSV                         | Phát hành hóa đơn điện tử (nhà cung cấp) |
| CRM-28         | Đối soát sao kê chuyển khoản               | Đối soát cổng thanh toán (Q09)           |
| CRM-35         | Chỉ tiêu và thực đạt theo cơ sở            | KPI theo phòng ban                       |
| CRM-37         | Ghi nhận giới thiệu, quà                   | Chính sách thưởng tự động                |
| CRM-42         | CSV phiếu thu, in/lưu PDF KPI              | Excel, gửi định kỳ (Q08)                 |
| CRM-46, LMS-49 | API key, API mở, webhook lead              | Thêm sự kiện; ghim DNS                   |
| LMS-04         | Tải bài giảng ra tệp HTML                  | Tệp đính kèm, chế độ offline thật        |
| LMS-12         | Gợi ý khóa theo tuổi, tiên quyết           | Lộ trình được duyệt                      |
| LMS-16         | Xin vào lớp bằng mã (tạo yêu cầu)          | Ghi danh tự động, trả phí                |
| LMS-26         | Câu kéo thả sắp xếp                        | Câu mã code (môi trường chạy riêng)      |
| LMS-28         | Rubric mẫu theo khóa                       | Version                                  |
| LMS-30         | Cuộc thi, nộp bài, chấm                    | Công bố kết quả công khai                |
| LMS-32         | Chuỗi tuần, nhiệm vụ tuần                  | Phần thưởng                              |
| WEB-04         | Học phí (bật theo trang), lớp sắp mở       | Giáo viên, FAQ dạng dữ liệu              |
| WEB-06         | Chuyên mục, thẻ, lọc                       | —                                        |
| WEB-14, 15     | Đăng ký từ lịch, khóa (tạo lead)           | Chọn giờ học thử trực tuyến              |
| WEB-20         | Danh mục bộ kit, sách                      | Giỏ hàng, thanh toán (Q09)               |
| WEB-28         | Lên lịch đăng, lịch sử, khôi phục          | —                                        |

## Đợt 8 (IMPLEMENTED, UNVERIFIED)

| Mã     | Đã viết                                                  | Còn thiếu                       |
| ------ | -------------------------------------------------------- | ------------------------------- |
| CRM-46 | Webhook ghim địa chỉ đã kiểm (chặn DNS rebinding)        | Thêm sự kiện                    |
| LMS-36 | Thông báo trong ứng dụng khi câu hỏi có trả lời          | Email, Zalo (Q08)               |
| LMS-29 | Bài tập gắn chương, sổ điểm theo chương (không trọng số) | Công thức trọng số (Q10)        |
| WEB-04 | Khối giáo viên, câu hỏi thường gặp trên trang khóa       | FAQ, giáo viên riêng từng khóa  |
| WEB-12 | Nút Messenger                                            | Nội dung thật (Q01/Q12)         |
| WEB-14 | Khung giờ học thử: quản lý, chọn khi đăng ký, giữ chỗ    | Email xác nhận, nhắc lịch (Q08) |
| WEB-24 | Feed Fanpage trên trang liên hệ, chỉ tải khi bấm         | Feed TikTok                     |
| CRM-13 | Lịch học trên dòng thời gian lead                        | Tin nhắn, email (Q08)           |
| CRM-23 | NPS                                                      | —                               |

Ghi chú: LMS-29, WEB-24 đã rời mục TODO bên dưới. Thêm: WEB-03 lọc theo mảng đào tạo; CRM-14 phân khúc theo số tiền đã đóng.

## TODO còn lại (chưa viết)

WEB-26 (đa ngôn ngữ: cần dịch toàn bộ giao diện và nội dung),
CRM-24 (ký số: cần nhà cung cấp).

CRM-09: đổi được tên bước (thêm/bớt bước phải đổi quy tắc chuyển trạng thái, chờ duyệt). LMS-28: mẫu rubric có số bản.

Phần PARTIAL còn lại: LMS-42 (giáo án đã dùng chung qua khóa học; giáo viên có được tự soạn không là câu hỏi B16),
LMS-46/CRM-45 (ngoại tuyến thật: cần service worker), WEB-26.

## BLOCKED

Xem `BLOCKERS_AND_DECISIONS.md`: LMS-05, 17, 22–24, 47; LMS-06, 25; CRM-16–19; INT-01–07, 10–13; WEB-16, 18, 22.
