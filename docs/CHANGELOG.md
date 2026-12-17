# Changelog

## Hoàn tất test P1 (2026-12-17)

- Gợi ý ưu đãi không còn bỏ sót ưu đãi hết hạn đúng hôm nay. Lịch công khai, lớp và bảng giá trên trang khóa học, hạn mặc định phiếu hỗ trợ tính ngày theo giờ Việt Nam (trước đây lệch một ngày từ 0 đến 7 giờ sáng).
- Người soạn nội dung của một cơ sở chỉ gắn được trẻ của cơ sở đó vào ảnh.
- Webhook từ chối thêm các địa chỉ IPv6 dạng `::a.b.c.d`.
- Thêm component test cho 14 màn P1 và integration test cho điểm theo chương, tự cấp chứng chỉ.

## Kiểm chứng P1 (2026-12-17)

- Báo cáo kênh tính đúng chi phí mỗi lead và CAC cho chiến dịch bắt đầu vào ngày cuối kỳ báo cáo.
- Thêm 31 integration test và 1 E2E cho các chức năng P1; E2E chạy được trên cổng web khác qua `E2E_WEB_PORT`.

## Quyết định thay PO, D-065 (2026-12-17)

- Giáo viên bắt đầu buổi muộn tới hết ngày hôm sau; học vụ hoàn thành được buổi quá giờ đã điểm danh.
- Lead tái đăng ký liên kết thẳng hồ sơ học viên cũ; doanh thu tư vấn viên tính theo lead nhập học gần nhất trước hợp đồng.
- Chăm sóc khách hàng xem được lịch lớp.
- Bảo lưu tối đa 2 lần mỗi ghi danh; hộp hoàn phí hiện số tiền gợi ý theo chính sách.
- Phụ huynh bật/tắt đồng ý đăng ảnh của con trên cổng; nhân viên ghi từ phiếu giấy. Ảnh website phải gắn trẻ đã đồng ý; rút đồng ý thì ảnh tự gỡ.
- Worker xóa hồ sơ ứng tuyển cũ hơn 365 ngày.

## Giới hạn .xlsx (2026-12-17)

- Nhập Excel từ chối tệp giải nén quá 40 MB hoặc quá 500 mục, kể cả khi tệp khai báo sai kích thước.

## Sửa việc tồn (2026-12-17)

- Webhook không còn bỏ sót sự kiện commit muộn hoặc trùng thời điểm ở mép lô; gửi trễ khoảng 60 giây. Chặn thêm vài dải địa chỉ không công khai.
- Ô chọn cơ sở và lớp tải đủ danh sách, không còn dừng ở 100.
- Vá `unzipper`, `uuid` (phụ thuộc của `exceljs`).
- `restore-check.sh` kiểm mọi bảng của database.

## 2026-12-17

- Thêm `docs/UAT_CHECKLIST.md`; chạy lại cổng kiểm tự động trước UAT.

## Sửa sau E2E đợt 18 (2026-12-17)

- nút lưu mẫu chứng chỉ trùng tên với nút `Lưu` (làm 4 spec đỏ), đổi thành `Cập nhật mẫu chứng chỉ`; `/certificates` vi phạm accessibility (`dl role=status`).

## Đợt 18 (2026-12-17)

- LMS-08: giáo viên cấp mã đăng nhập, QR cho học viên lớp mình.
- LMS-15: danh sách linh kiện của bài lắp ráp.
- LMS-29: bài gắn buổi học, sổ điểm theo buổi.
- LMS-33: mẫu chứng chỉ (tiêu đề, lời, người ký).
- WEB-15: chọn lớp khi đăng ký trên website.
- WEB-19: popup hiện khi cuộn hoặc rời trang.
- CRM-46: nhập học viên từ tệp .xlsx.

## Chấm lại tiến độ (2026-12-17)

- DONE 26/143 (không đổi); UNVERIFIED 55; PARTIAL 44; TODO 11; BLOCKED 7. DONE + UNVERIFIED 81/143 = 56,6% (P1 51/76 = 67,1%).
- Không đổi mã.

## Đợt 17 (2026-12-17)

- Quyền CUSTOMER_CARE (xem học viên, xử lý khiếu nại); hạn khiếu nại mặc định 48 giờ (CRM-22).
- LMS-29: điểm tổng kết 30% chuyên cần, 70% bài. LMS-33: tự cấp chứng chỉ khi hoàn thành ghi danh và đạt ngưỡng; mã QR tra cứu.
- LMS-25, LMS-37: tệp học viên nộp và ảnh, video theo báo cáo từng em.
- CRM-09: ẩn cột pipeline khi trống. CRM-42: tải lead, phiếu thu dạng Excel.
- LMS-46: thông báo đẩy. WEB-32: reCAPTCHA v3 cho form đăng ký (bật bằng `.env`).

## Đợt 16 (2026-12-17)

- CRM-02: công nợ còn mở và hợp đồng đi theo học viên khi đổi cơ sở.
- WEB-10, LMS-30: trang `/competitions`, đăng ký dự thi, nhiều vòng, công bố kết quả ẩn bớt tên.
- WEB-14: gán giáo viên cho khung giờ học thử; phụ huynh chọn giáo viên.
- LMS-04: tải tệp đính kèm và video kèm trang bài giảng dùng khi mất mạng.
- LMS-40: phụ huynh bấm "Đăng ký học tiếp".
- LMS-49, CRM-46: thêm sự kiện webhook; nhập học viên từ link CSV Google Sheets.
- WEB-26: trang đăng nhập và thông báo lỗi có tiếng Anh.
- WEB-27: sửa viền ô nhập đạt tương phản WCAG AA; test tương phản màu.
- Migration mới `20261221000000_results_trial_teacher`.

## Đợt 15 (2026-12-17, UNVERIFIED)

- WEB-24: trang liên hệ có nút xem video TikTok, chỉ tải khi bấm.
- WEB-21: Open Graph mặc định cho các trang chưa khai báo riêng.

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

- Canonical các trang website; nhúng video TikTok; nút chat Messenger/Zalo; nút đổi cỡ chữ.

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

## Tài liệu — kiểm lại tiến độ trên `2c112af` (2026-12-17)

- Số liệu không đổi (DONE 26/143); ghi nhận lint, typecheck, unit, build exit 0. Không đổi mã.

## Tài liệu — báo cáo tiến độ sau đợt 8 (2026-12-17)

- Chấm lại 143 mã: DONE 26, UNVERIFIED 18, PARTIAL 75, TODO 17, BLOCKED 7. Không đổi mã.

## 2026-12-17 (đợt 8, chưa kiểm thử)

- Bảo mật: webhook chỉ kết nối tới địa chỉ công khai đã kiểm (chặn DNS rebinding).
- Website: khung giờ học thử, giáo viên và câu hỏi thường gặp, nút Messenger, feed Fanpage.
- LMS: điểm theo chương, báo trả lời hỏi đáp. CRM: NPS, lịch học trên dòng thời gian lead.

## 2026-12-17 (đợt 5–7, chưa kiểm thử)

- CRM: chấm điểm, giới thiệu, tệp đính kèm, kéo thả, phân khúc, giao việc tự động, chỉ tiêu, đối soát, lịch sử chuyển cơ sở.
- LMS: câu sắp xếp, rubric mẫu, mã lớp, cuộc thi, gợi ý khóa, nhiệm vụ tuần, bản tải ngoại tuyến, API mở và webhook.
- Website: chuyên mục/thẻ, lên lịch đăng và lịch sử trang, học phí và lớp trên trang khóa, danh mục bộ kit.

## 2026-12-17 (đợt tự động, chưa kiểm thử)

- Website: khối nội dung và media, bản tin, tra cứu chứng chỉ, trang chiến dịch, giao diện tối, cài như ứng dụng.
- Vận hành: khiếu nại, khảo sát, chiến dịch và chi phí, kho học cụ, chấm công, hỏi đáp lớp.
- Cổng học viên, phụ huynh: học liệu, hồ sơ năng lực, điểm danh, học phí.
- Khác: sao chép khóa học, xuất CSV lead, báo cáo nguy cơ bỏ học, nhắc việc tự động.

## Tài liệu — kiểm lại tiến độ (2026-12-17)

- Viết lại `docs/PROJECT_PROGRESS_REPORT.md`: 26/143 requirement DONE về mã (WEB-12 hạ về PARTIAL). Không đổi mã.

## 2026-12-17 — Đóng C1, H1–H5 (đã chạy test, chưa UAT)

- Bắt đầu, hoàn thành buổi từ giao diện; lối vào cho giáo viên; học bù; sửa lớp, phòng, thêm buổi.
- Form tư vấn hỏi ngày sinh và chương trình; nhập học dùng lại hồ sơ học viên; sửa lead và phụ huynh.
- Website: lọc, phân trang, liên hệ, bản đồ, chia sẻ, SEO. Công nợ theo cơ sở/khóa.

## Bỏ xác thực hai bước (2026-12-17)

- Xóa TOTP và mã khôi phục: endpoint `/auth/mfa/*`, `POST /users/:id/reset-mfa`, màn thiết lập và nhập mã, biến `MFA_ENCRYPTION_KEY`. Đăng nhập chỉ cần mật khẩu.
- Cột và bảng MFA trong database được giữ nguyên, không có migration.

## Tài liệu — báo cáo tiến độ (2026-12-17)

- Thêm `docs/PROJECT_PROGRESS_REPORT.md`: đánh giá mức hoàn thiện mã theo PRD và plan. Không đổi mã.

## F07 — tìm kiếm hợp đồng và công nợ (2026-12-16)

- Thêm: `GET /contracts` và `GET /receivables` nhận `search` (tên học viên hoặc số hợp đồng); ô tìm trên hai màn.
- Sửa: tổng và dòng của danh sách công nợ đọc cùng một snapshot database.

## F07 — phân trang và tổng hợp bằng SQL (2026-12-16)

- Đổi API: `GET /contracts` và `GET /receivables` nhận `page`, `pageSize` (mặc định 20, tối đa 100), trả `items`, `page`, `pageSize`, `total`. Tổng còn phải thu và quá hạn tính trên toàn bộ kết quả lọc.
- Báo cáo tài chính và công nợ cộng trong database, không đọc toàn bộ dòng.
- Sửa: phiên kết nối database luôn UTC; xác nhận hợp đồng khóa dòng ghi danh.

## F07 — sửa sau security review (2026-12-16)

- Sửa: thu tiền và hủy hợp đồng khóa cùng một dòng hợp đồng; khoản nợ mới không còn bị đẩy khỏi danh sách; ngày không tồn tại, số tiền vượt giới hạn và khóa idempotency dùng lại với nội dung khác bị từ chối.
- Sửa UI: đợt thu cuối tháng, ô hạn trống, nút không đủ quyền, số tổng cũ sau khi thu.
- Thêm: doanh thu theo cơ sở và khóa học, lọc theo ngày trên màn công nợ (CRM-41).

## 0.13.0 — chưa phát hành (F07 Học phí và hợp đồng)

### Added

- Bảng giá theo khóa (trọn khóa hoặc theo buổi, hiệu lực theo ngày, theo cơ sở hoặc toàn hệ thống) và ưu đãi cố định/phần trăm chọn tay (CRM-25).
- Hợp đồng gắn ghi danh: nháp → xác nhận với các đợt thu → hủy; ảnh chụp giá và ưu đãi lúc lập; một hợp đồng còn hiệu lực mỗi ghi danh (CRM-24).
- Phiếu thu và hoàn phí bất biến, chặn thu trùng bằng khóa idempotency, không thu vượt số phải thu kể cả khi gửi đồng thời; công nợ và quá hạn (CRM-26).
- Báo cáo tài chính theo cơ sở và khóa (CRM-41, API); dashboard hiện "đã ký" và "đã thu" khi có quyền tài chính.
- Quyền `finance:read`, `finance:manage`, `finance:refund`; vai trò ACCOUNTANT có quyền tài chính; migration `billing`, `billing_constraints`; màn `/staff/pricing`, `/staff/contracts`, `/staff/receivables`.

### Not added

- Combo, tự áp ưu đãi, hóa đơn điện tử, thanh toán online, ký số, nhắc nợ qua kênh ngoài, cổng phụ huynh xem học phí.

## 0.12.0 — chưa phát hành (F12 Báo cáo, phần không phụ thuộc F07)

### Added

- Dashboard điều hành (CRM-38): lead, tỷ lệ chuyển đổi, phễu, sĩ số, tái đăng ký, theo kỳ và cơ sở. Mẫu số 0 hiển thị N/A, doanh thu hiển thị "chưa có dữ liệu".
- Báo cáo hiệu suất tư vấn viên (CRM-39) và hiệu quả kênh/chiến dịch (CRM-40); chi phí mỗi lead và CAC là N/A.
- Quyền `reports:read` (ADMIN, DIRECTOR, BRANCH_MANAGER, MARKETING), phạm vi theo cơ sở; màn `/staff/dashboard`.

### Not added

- Báo cáo tài chính (CRM-41, cần F07), xuất Excel/PDF và gửi định kỳ (CRM-42, P2), pilot/UAT thật.

## 0.11.0 — chưa phát hành (F11 Migration và liên thông, phần không phụ thuộc PSE)

### Added

- Nhập học viên và phụ huynh từ CSV theo mẫu FutureTech: chạy thử, lỗi theo dòng, chỉ ghi khi không có dòng lỗi (một transaction), chạy lại không tạo trùng (`ExternalId`), khóa theo nguồn khi nhập đồng thời, ghi `ImportJob` và audit. Phụ huynh tạo ra chưa xác minh; số điện thoại thuộc phụ huynh khác tên bị chặn.
- Xuất học viên CSV cùng cột với mẫu nhập, chặn công thức trong ô, có audit.
- Báo cáo tiến độ học tập (LMS-43): theo lớp và theo học viên (chuyên cần, bài đã nộp, điểm trung bình đã công bố).
- Màn `/staff/imports` và `/staff/reports`; migration `import_jobs` và `import_jobs_check`.

### Not added

- Cột PSE ONE (Q02 chưa trả lời, chưa có file mẫu), nhập lớp và công nợ (F07), đồng bộ hai chiều và webhook (LMS-48), thời gian học.

## 0.10.0 — chưa phát hành (F10 Cổng phụ huynh và thông báo)

### Added

- Thông báo trong ứng dụng cho học viên và phụ huynh có liên kết đã xác minh: công bố điểm, cấp chứng chỉ, báo cáo sau buổi, thông báo lớp; mỗi sự kiện chỉ một thông báo mỗi người (ràng buộc duy nhất).
- Báo cáo sau buổi học (nội dung chung và nhận xét riêng từng học viên) do giáo viên chính, giáo viên của buổi hoặc giáo vụ gửi.
- Cổng phụ huynh và học viên: chuyên cần, báo cáo, điểm, chứng chỉ, hộp thông báo; thông báo cho lớp từ trang bài tập của lớp.
- Migration `notifications`.

### Not added

- Email, Zalo ZNS, SMS (Q08 mở, chưa có nhà cung cấp); màn hình ghi rõ chưa kết nối.

## 0.9.0 — chưa phát hành (F09 Bài tập, đánh giá, chứng chỉ)

### Added

- Ngân hàng câu hỏi theo khóa (trắc nghiệm, đúng/sai, điền khuyết, tự luận); bài trắc nghiệm (giới hạn thời gian, số lần, xáo trộn, tự chấm) và bài dự án (văn bản, liên kết HTTPS) cho lớp; đăng bài sao chép câu hỏi nên sửa ngân hàng không đổi bài đã đăng.
- Chấm bài theo từng tự luận hoặc rubric mẫu 4 tiêu chí, nhận xét, công bố điểm có audit, sổ điểm của lớp.
- Cổng học viên: làm bài, nộp bài, xem điểm đã công bố; cổng phụ huynh xem điểm và chứng chỉ của con.
- Chứng chỉ: cấp khi chuyên cần và điểm trung bình đạt mức, lưu mức đã dùng, thu hồi có lý do.
- Quyền `assessment:work`; migration `assessment` với ràng buộc.

## 0.8.0 — chưa phát hành (F04 Website và CMS)

### Added

- Website công khai: trang chủ, giới thiệu, khóa học (từ danh mục F05), lịch khai giảng, tin tức, liên hệ và form đăng ký tư vấn vào CRM (giữ UTM).
- CMS: trang/bài viết/trang khóa học, bản nháp tách khỏi bản đăng, EDITOR/MARKETING soạn, ADMIN đăng, SEO, `sitemap.xml`, `robots.txt`.
- Cấu hình thương hiệu, liên hệ, menu, footer, mã theo dõi; thanh đồng ý cookie, chỉ nạp GA4/GTM/Meta Pixel sau khi đồng ý; đổi lựa chọn được.

### Security

- Sửa 6 phát hiện của security review (giới hạn tốc độ theo khách, lọc HTML khi đọc, chống ghi đè đồng thời, rút lại đồng ý cookie).

## 0.7.0 — chưa phát hành (F03 CRM tuyển sinh)

### Added

- Lead từ form website công khai (đồng ý, chống bot, giới hạn tốc độ), nhập tay, nhập CSV; nguồn và UTM được giữ.
- Chống trùng theo SĐT/email chuẩn hóa trong cơ sở, gộp hồ sơ bằng tay; gửi lặp không tạo hồ sơ mới.
- Phân lead round-robin trong cơ sở, giao lại bởi quản lý cơ sở.
- Pipeline dạng cột (lead mới → liên hệ → học thử → chốt → nhập học / mất, bắt buộc lý do), lịch sử chuyển bước, thẻ phân nhóm.
- Lịch học thử, ghi kết quả; việc cần làm có hạn; nhập học tạo hồ sơ học viên và phụ huynh.
- Dòng thời gian 360° của lead (chỉ ghi thêm).

### Security

- Sửa 8 phát hiện của security review, gồm 5 medium (nhập học dùng nhầm hồ sơ phụ huynh, giao dịch nhập CSV quá thời hạn, khóa lẫn nhau, ghi chú tự do từ người lạ, lộ mã cơ sở).

## 0.6.0 — chưa phát hành (F08 Giảng dạy tại lớp)

### Added

- Gắn bài giảng vào buổi (từng buổi hoặc theo thứ tự khóa), bản đã dạy được ghim, không đổi khi công bố bản mới.
- Cửa sổ truy cập học liệu: xem từ 7 ngày trước, dạy từ 1 giờ trước.
- Chế độ trình chiếu toàn màn hình, tiến độ từng slide, ghi chú riêng của giáo viên.
- Danh sách tên miền được duyệt cho link ngoài (mặc định chặn), trang quản lý cho quản trị viên.
- Bảng điều khiển giáo viên: hôm nay, chờ điểm danh, buổi chưa có bài, lớp của tôi.

### Security

- Sửa 2 phát hiện medium của security review: ghim phiên bản khi lưu tiến độ; chỉ giáo viên chính ghi tiến độ.

## 0.5.0 — chưa phát hành (F06 Học vụ, lịch, điểm danh)

### Added

- Phòng học, lớp học, lịch tuần sinh buổi tự động (giờ Việt Nam); ràng buộc database chống trùng phòng và giáo viên.
- Ghi danh có cảnh báo tuổi/tiên quyết, bảo lưu, chuyển lớp, học bù, lịch sử.
- Điểm danh một bản ghi chung, cửa sổ sửa của giáo viên, lịch sử sửa có lý do.
- Cổng giáo viên (lịch dạy, điểm danh), lịch 14 ngày trong cổng phụ huynh và học viên.

### Security

- Sửa 10 phát hiện của security review.

## 0.4.0 — chưa phát hành (F05 Chương trình và học liệu)

### Added

- Chương trình, khóa (cấp độ, độ tuổi, tiên quyết), chương, bài, thẻ, tìm kiếm.
- Phiên bản bài học: nháp, chờ duyệt, công bố, lưu trữ; bản công bố bất biến trong database.
- Trình soạn thảo, tệp riêng tư qua signed URL, link và video YouTube.
- Gán giáo viên theo khóa.

### Security

- Sửa 10 phát hiện của security review, gồm lỗi cho phép bỏ qua kiểm tra loại tệp.
- CORS của object storage khóa về `APP_ORIGIN`.

## 0.3.0 — chưa phát hành (F02 Hồ sơ học viên và phụ huynh)

### Added

- Hồ sơ học viên (mã HV), phụ huynh theo số điện thoại, liên kết có xác minh.
- Cổng phụ huynh (chuyển đổi giữa các con) và cổng học viên; đăng nhập học viên bằng QR/mã dùng một lần.
- Quyền theo cơ sở chính cho Tư vấn, Học vụ, Quản lý cơ sở.

### Security

- Sửa 10 phát hiện của security review, gồm lỗi critical cho phép cơ sở khác lấy tài khoản phụ huynh.

## 0.2.0 — chưa phát hành (F01 Identity)

### Added

- Đăng nhập email/SĐT + mật khẩu, đổi mật khẩu bắt buộc, TOTP và mã khôi phục, phiên phía server.
- Phân quyền theo vai trò và cơ sở, từ chối mặc định; chống CSRF theo Origin; rate limit.
- Màn hình quản lý tài khoản, cơ sở, nhật ký; nhật ký chỉ ghi thêm.
- Lệnh `admin:create`; script sao lưu và kiểm tra phục hồi; cấu hình Nginx tham chiếu.

### Security

- Sửa 10 phát hiện của security review trước khi phát hành.

## 0.1.0 — chưa phát hành (F00 Bootstrap, Gate G0 đạt 2026-12-15)

### Added

- Monorepo npm Workspaces + Turborepo; TypeScript strict, ESLint, Prettier.
- API NestJS: `/api/v1/health/live|ready`, Swagger, error envelope, request ID, che log.
- Web Next.js: design tokens, app shell 5 khu vực, trạng thái loading/empty/error/success/no permission, `/status`.
- Worker BullMQ: smoke job, retry tối đa 3 lần.
- PostgreSQL + Prisma migration `init_platform`, seed giả chạy lại được.
- Docker Compose: PostgreSQL, Redis, SeaweedFS.
- Test unit/integration/E2E; workflow CI; tài liệu dự án.

## 2026-12-17 — Đợt 9 (chưa kiểm thử)

- Thêm: thông báo cho nhân viên và giáo viên; nhắn tin giáo viên–phụ huynh; luật phân lead; ROI chiến dịch; câu hỏi viết mã; liên kết lớp trực tuyến; xuất lịch `.ics`; in chứng chỉ; trang ngoại tuyến; TikTok Pixel, xác minh Search Console; nhúng YouTube; thu nhỏ ảnh khi tải.
- Đổi: bộ lọc khóa học áp trên toàn danh mục; thêm header CSP cơ bản, HSTS, Permissions-Policy.
- Sửa: lead đã nhập học không còn hiện thẻ lỗi cho vai trò thiếu quyền xem hồ sơ.

- Thêm (đợt 9b): form ứng tuyển và xử lý hồ sơ; hạn xử lý phiếu phản hồi; lịch sử giao dịch học phí trên cổng phụ huynh; khóa đã hoàn thành trong hồ sơ năng lực; lời chúc sinh nhật, mời đánh giá khi xong khóa; trang Giới thiệu.
