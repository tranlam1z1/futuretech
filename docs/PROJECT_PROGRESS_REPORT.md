# FutureTech — Báo cáo tiến độ triển khai mã nguồn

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

> Đợt 9: mục 1, 2, 6 và danh sách mã ở mục 7, 8 đã cập nhật. Cột "Còn thiếu" của mục 7, bảng phase (3), work package và số route/model (4) chưa chấm lại; xem bảng Đợt 9 trong `AUTONOMOUS_TASK_QUEUE.md`.

Cập nhật: **2026-12-17** · Branch `main` · Commit `1f560d5` cộng đợt C1, H1–H5 và đợt tự động 1–8, tất cả chưa commit.

**Mã của đợt tự động 1–8 chưa generate Prisma client, typecheck, lint, build, test hay chạy (D-054). 13 migration viết tay chưa áp dụng.** Các số "UNVERIFIED" là đánh giá trên giấy, không phải bằng chứng chạy được.

Cách đọc:

- `DONE` = mã nguồn đủ phạm vi PRD và đã qua lần biên dịch trước đợt tự động. **Không** có nghĩa đã nghiệm thu hay sẵn sàng Production.
- `UNVERIFIED` = mã viết ở đợt tự động, đọc thấy đủ phạm vi PRD, chưa biên dịch. Không tính vào DONE.
- `PARTIAL` = có mã nhưng thiếu khả năng PRD yêu cầu.
- Đơn vị chính: 143 mã requirement (129 chức năng + 14 INT). Priority và phase lấy từ `IMPLEMENTATION_PLAN_FutureTech.md`.
- Mã `DONE` cũ cũng bị đợt tự động sửa chung file; chưa kiểm lại hồi quy.

## 1. Tổng tiến độ

| Chỉ số                           | Giá trị                        |
| -------------------------------- | ------------------------------ |
| Requirement DONE, toàn dự án     | **26/143 = 18,2%** (không đổi) |
| Requirement DONE, P1 (MVP)       | **26/76 = 34,2%** (không đổi)  |
| DONE + UNVERIFIED, toàn dự án    | 49/143 = 34,3%                 |
| DONE + UNVERIFIED, P1            | 39/76 = 51,3%                  |
| Requirement đã có mã, toàn dự án | 120/143 = 83,9%                |
| Requirement đã có mã, P1         | 74/76 = 97,4%                  |
| Task phát triển DONE, F00–F12    | 35/56 = 62,5% (không đổi)      |
| Task phát triển DONE, toàn plan  | 35/87 = 40,2% (không đổi)      |

## 2. Theo priority và hệ thống

| Phạm vi     | Tổng | DONE | UNVERIFIED | PARTIAL | TODO | BLOCKED | DONE  | DONE + UNVERIFIED |
| ----------- | ---- | ---- | ---------- | ------- | ---- | ------- | ----- | ----------------- |
| Toàn dự án  | 143  | 26   | 23         | 71      | 16   | 7       | 18,2% | 34,3%             |
| P1          | 76   | 26   | 13         | 35      | 0    | 2       | 34,2% | 51,3%             |
| P2          | 39   | 0    | 7          | 26      | 6    | 0       | 0,0%  | 17,9%             |
| P3          | 14   | 0    | 2          | 7       | 5    | 0       | 0,0%  | 14,3%             |
| TBD         | 14   | 0    | 1          | 3       | 5    | 5       | 0,0%  | 7,1%              |
| Website     | 33   | 5    | 7          | 18      | 3    | 0       | 15,2% | 36,4%             |
| CRM         | 47   | 10   | 8          | 25      | 3    | 1       | 21,3% | 38,3%             |
| LMS         | 49   | 11   | 7          | 25      | 5    | 1       | 22,4% | 36,7%             |
| Integration | 14   | 0    | 1          | 3       | 5    | 5       | 0,0%  | 7,1%              |

## 3. Tiến độ từng Phase

| Phase | Tên                        | Task phát triển DONE | Requirement DONE | Requirement UNVERIFIED | Tổng requirement |
| ----- | -------------------------- | -------------------- | ---------------- | ---------------------- | ---------------- |
| F00   | Bootstrap                  | 8/8 = 100,0%         | 0                | 0                      | 0                |
| F01   | Identity, tổ chức, bảo mật | 2/4 = 50,0%          | 5                | 0                      | 10               |
| F02   | Hồ sơ học viên, phụ huynh  | 2/4 = 50,0%          | 2                | 0                      | 3                |
| F03   | CRM tuyển sinh             | 2/4 = 50,0%          | 2                | 2                      | 10               |
| F04   | Website, CMS               | 1/4 = 25,0%          | 4                | 5                      | 18               |
| F05   | Chương trình, học liệu     | 4/4 = 100,0%         | 3                | 0                      | 5                |
| F06   | Học vụ, lịch, điểm danh    | 4/4 = 100,0%         | 3                | 0                      | 6                |
| F07   | Học phí, hợp đồng          | 4/4 = 100,0%         | 0                | 0                      | 3                |
| F08   | Giảng dạy tại lớp          | 4/4 = 100,0%         | 3                | 1                      | 4                |
| F09   | Bài tập, chứng chỉ         | 1/4 = 25,0%          | 1                | 0                      | 5                |
| F10   | Cổng phụ huynh, thông báo  | 1/4 = 25,0%          | 0                | 1                      | 4                |
| F11   | Migration, liên thông      | 1/4 = 25,0%          | 1                | 0                      | 4                |
| F12   | Báo cáo, pilot P1          | 1/4 = 25,0%          | 2                | 1                      | 4                |
| F21   | Kho, HR, lương, KPI        | 0/4 = 0,0%           | 0                | 0                      | 4                |
| F22   | CRM mở rộng                | 0/4 = 0,0%           | 0                | 1                      | 12               |
| F23   | Website mở rộng            | 0/4 = 0,0%           | 0                | 1                      | 10               |
| F24   | LMS mở rộng                | 0/4 = 0,0%           | 0                | 3                      | 13               |
| F31   | LMS nâng cao               | 0/4 = 0,0%           | 0                | 1                      | 8                |
| F32   | CRM/website nâng cao       | 0/4 = 0,0%           | 0                | 1                      | 6                |
| I00   | Integration track          | 0/7 = 0,0%           | 0                | 1                      | 14               |

Task phát triển chưa đổi vì mã đợt tự động chưa được xác minh.

### Theo work package

| Work package | Tổng | DONE | UNVERIFIED | PARTIAL | TODO | BLOCKED | DONE  | DONE + UNVERIFIED |
| ------------ | ---- | ---- | ---------- | ------- | ---- | ------- | ----- | ----------------- |
| F01          | 10   | 5    | 0          | 4       | 0    | 1       | 50,0% | 50,0%             |
| F02          | 3    | 2    | 0          | 1       | 0    | 0       | 66,7% | 66,7%             |
| F03          | 10   | 2    | 2          | 6       | 0    | 0       | 20,0% | 40,0%             |
| F04          | 18   | 4    | 5          | 9       | 0    | 0       | 22,2% | 50,0%             |
| F05          | 5    | 3    | 0          | 2       | 0    | 0       | 60,0% | 60,0%             |
| F06          | 6    | 3    | 0          | 3       | 0    | 0       | 50,0% | 50,0%             |
| F07          | 3    | 0    | 0          | 3       | 0    | 0       | 0,0%  | 0,0%              |
| F08          | 4    | 3    | 1          | 0       | 0    | 0       | 75,0% | 100,0%            |
| F09          | 5    | 1    | 0          | 4       | 0    | 0       | 20,0% | 20,0%             |
| F10          | 4    | 0    | 1          | 2       | 0    | 1       | 0,0%  | 25,0%             |
| F11          | 4    | 1    | 0          | 3       | 0    | 0       | 25,0% | 25,0%             |
| F12          | 4    | 2    | 1          | 1       | 0    | 0       | 50,0% | 75,0%             |
| F21          | 4    | 0    | 0          | 4       | 0    | 0       | 0,0%  | 0,0%              |
| F22          | 12   | 0    | 1          | 8       | 3    | 0       | 0,0%  | 8,3%              |
| F23          | 10   | 0    | 1          | 7       | 2    | 0       | 0,0%  | 10,0%             |
| F24          | 13   | 0    | 3          | 9       | 1    | 0       | 0,0%  | 23,1%             |
| F31          | 8    | 0    | 1          | 2       | 5    | 0       | 0,0%  | 12,5%             |
| F32          | 6    | 0    | 1          | 4       | 1    | 0       | 0,0%  | 16,7%             |
| I00          | 14   | 0    | 1          | 3       | 5    | 5       | 0,0%  | 7,1%              |

## 4. Module và lớp kỹ thuật

Bảng theo module, epic và lớp Database/Backend/API/Frontend của bản trước **không còn đúng và chưa được chấm lại**. Xem lại bản trước trong Git sau khi commit, hoặc chấm lại sau khi build xanh.

Đo trên mã hiện tại:

- API: 278 route trong `apps/api/src` (bản trước ghi 189). Chưa đối chiếu lại route với lời gọi của web.
- Database: 77 model, 30 thư mục migration (13 chưa áp dụng).
- Worker: job `smoke`, thêm vòng lặp 15 phút cho nhắc việc và lịch; cần `DATABASE_URL`.

## 5. Đã hoàn thành (26)

| Mã     | Chức năng                                            | Priority |
| ------ | ---------------------------------------------------- | -------- |
| LMS-01 | Chế độ giảng bài trên lớp (trình chiếu)              | P1       |
| LMS-02 | Bài giảng gắn với lớp và lịch dạy                    | P1       |
| LMS-03 | Học liệu dùng chung nhiều cơ sở                      | P1       |
| LMS-07 | Tài khoản phụ huynh liên kết con                     | P1       |
| LMS-09 | Phân quyền                                           | P1       |
| LMS-11 | Cây chương trình: Chương trình → Khoá → Chương → Bài | P1       |
| LMS-14 | Thư viện học liệu dùng chung                         | P1       |
| LMS-20 | Điểm danh buổi học                                   | P1       |
| LMS-27 | Bài tập & bài kiểm tra                               | P1       |
| LMS-41 | Bảng điều khiển giáo viên                            | P1       |
| LMS-48 | Tích hợp CRM & Website                               | P1       |
| WEB-05 | Lịch khai giảng                                      | P1       |
| WEB-13 | Form đăng ký tư vấn / học thử                        | P1       |
| WEB-25 | Responsive                                           | P1       |
| WEB-30 | Phân quyền quản trị                                  | P1       |
| WEB-31 | Quản lý menu, footer, cấu hình chung                 | P1       |
| CRM-01 | Quản lý đa cơ sở                                     | P1       |
| CRM-06 | Chống trùng lead                                     | P1       |
| CRM-10 | Lý do thất bại                                       | P1       |
| CRM-12 | Hồ sơ phụ huynh – học viên                           | P1       |
| CRM-29 | Quản lý lớp, lịch, phòng, giáo viên                  | P1       |
| CRM-31 | Chuyển lớp, bảo lưu, nghỉ học                        | P1       |
| CRM-38 | Dashboard điều hành                                  | P1       |
| CRM-41 | Báo cáo tài chính                                    | P1       |
| CRM-43 | Phân quyền theo vai trò & cơ sở                      | P1       |
| CRM-44 | Nhật ký hoạt động (audit log)                        | P1       |

## 6. Chờ xác minh (23 mã UNVERIFIED)

| Mã     | Chức năng                                                 | Priority | Đã viết                                                 | Lưu ý                                         |
| ------ | --------------------------------------------------------- | -------- | ------------------------------------------------------- | --------------------------------------------- |
| LMS-21 | Nhúng / liên kết phần mềm học coding & robotics bên ngoài | P1       | Học viên mở học liệu/liên kết, ghi truy cập             | SSO chỉ khi phần mềm hỗ trợ, chưa rõ phần mềm |
| LMS-28 | Rubric chấm dự án                                         | P2       | Rubric mẫu theo khóa, có số bản                         | —                                             |
| LMS-32 | Nhiệm vụ & chuỗi ngày học                                 | P3       | Chuỗi tuần, nhiệm vụ tuần                               | —                                             |
| LMS-34 | Tra cứu & xác thực chứng chỉ công khai                    | P2       | Trang tra cứu chứng chỉ công khai                       | —                                             |
| LMS-36 | Diễn đàn / hỏi đáp theo lớp                               | P2       | Hỏi đáp theo lớp, ẩn bài, báo trả lời                   | —                                             |
| LMS-38 | Theo dõi tiến độ & kết quả của con                        | P1       | Phụ huynh xem điểm danh, bài/dự án, điểm, lịch          | —                                             |
| WEB-01 | Trang chủ                                                 | P1       | Khối banner, cảm nhận trên trang chủ                    | Cần nội dung thật                             |
| WEB-06 | Tin tức / Blog                                            | P1       | Chuyên mục, thẻ, lọc                                    | —                                             |
| WEB-08 | Sản phẩm học viên                                         | P2       | Khối sản phẩm học viên, nhân viên duyệt đăng            | Đồng ý của phụ huynh (B10, Q07)               |
| WEB-09 | Cảm nhận phụ huynh / học viên                             | P1       | Khối cảm nhận có ảnh/video                              | Cần nội dung thật                             |
| WEB-12 | Liên hệ & bản đồ                                          | P1       | Địa chỉ, chỉ đường từng cơ sở; Zalo, Messenger, hotline | Cần nội dung thật                             |
| WEB-28 | Quản lý trang, bài viết, banner                           | P1       | Lên lịch đăng, lịch sử, khôi phục; khối banner          | —                                             |
| CRM-07 | Chấm điểm & phân loại lead                                | P2       | Chấm điểm lead theo quy tắc                             | Công thức chưa được duyệt                     |
| CRM-08 | Theo dõi nguồn & UTM                                      | P1       | Chiến dịch, chi phí, chi phí mỗi lead                   | —                                             |
| CRM-14 | Gắn thẻ & phân nhóm                                       | P1       | Phân khúc tuổi, chương trình, khu vực, giá trị          | —                                             |
| CRM-37 | Chương trình giới thiệu (referral)                        | P3       | Ghi nhận giới thiệu, quà                                | Chính sách thưởng                             |
| CRM-40 | Báo cáo hiệu quả kênh/chiến dịch                          | P1       | Chi phí mỗi lead, CAC                                   | Cần dữ liệu chi phí thật                      |
| INT-08 | Phần mềm học coding & robotics bên ngoài                  | TBD      | Mở liên kết từ bài học                                  | SSO chỉ khi phần mềm hỗ trợ                   |
| LMS-26 | Ngân hàng câu hỏi                                         | P1       | Câu sắp xếp kéo thả, câu viết mã                        | Giáo viên chấm, không chạy mã                 |
| CRM-05 | Phân phối lead tự động                                    | P1       | Luật theo nguồn, chương trình                           | —                                             |
| CRM-11 | Quản lý lịch học thử                                      | P1       | Khung giờ, nhắc tư vấn viên trước 24 giờ                | Nhắc phụ huynh ngoài ứng dụng (Q08)           |
| CRM-36 | Quản lý chiến dịch                                        | P2       | Ngân sách, lead, nhập học, doanh thu, ROI               | —                                             |
| WEB-11 | Tuyển dụng                                                | P2       | Khối tuyển dụng, form ứng tuyển, xử lý hồ sơ            | Thời hạn lưu hồ sơ (B18)                      |

## 7. Đang triển khai (71 mã PARTIAL)

| Mã     | Chức năng                                         | Priority | Thêm ở đợt này                                  | Còn thiếu                                                                                                    |
| ------ | ------------------------------------------------- | -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| LMS-04 | Dự phòng khi mạng yếu                             | P2       | Tải bài giảng ra tệp HTML                       | Video, tệp đính kèm khi mất mạng                                                                             |
| LMS-06 | Đăng ký/đăng nhập                                 | P1       | —                                               | Google, OTP, đăng ký, SSO website                                                                            |
| LMS-08 | Tài khoản học viên không cần email                | P1       | —                                               | Giáo viên không tự cấp được mã; chưa có mã lớp                                                               |
| LMS-10 | Hồ sơ năng lực học viên                           | P2       | Huy hiệu, chứng chỉ, dự án                      | Lộ trình đã hoàn thành                                                                                       |
| LMS-12 | Lộ trình học theo cấp độ & độ tuổi                | P1       | Gợi ý khóa theo tuổi, tiên quyết                | Điều kiện mở khóa mới chỉ cảnh báo; lộ trình được duyệt                                                      |
| LMS-13 | Bài học đa định dạng                              | P1       | —                                               | SCORM/H5P (D-030)                                                                                            |
| LMS-16 | Chế độ ghi danh                                   | P1       | Xin vào lớp bằng mã                             | Ghi danh tự do, trả phí; thời hạn truy cập                                                                   |
| LMS-18 | Lịch học & nhắc lịch                              | P1       | Nhắc lịch trong ứng dụng                        | Email, Zalo, Google Calendar                                                                                 |
| LMS-25 | Nộp & chấm dự án                                  | P1       | —                                               | Chưa nộp được tệp/video (chỉ chữ và link)                                                                    |
| LMS-29 | Sổ điểm & nhận xét                                | P1       | Điểm theo chương                                | Nhận xét định kỳ gửi phụ huynh; trọng số (Q10)                                                               |
| LMS-30 | Cuộc thi trực tuyến                               | P3       | Cuộc thi, nộp, chấm                             | Vòng thi, bảng xếp hạng, công bố kết quả                                                                     |
| LMS-31 | Điểm, huy hiệu, cấp độ, bảng xếp hạng             | P2       | Điểm, huy hiệu, cấp độ                          | Bảng xếp hạng; thang điểm theo tuổi (B9)                                                                     |
| LMS-33 | Chứng chỉ điện tử                                 | P1       | —                                               | Mẫu tùy biến, mã QR, tự cấp, bản in/PDF; buổi quá giờ chưa bắt đầu thì không tính chuyên cần (B1)            |
| LMS-35 | Thông báo & tin nhắn                              | P1       | —                                               | Email, Zalo; nhắn tin giáo viên–phụ huynh                                                                    |
| LMS-37 | Nhật ký học tập gửi phụ huynh                     | P1       | —                                               | Ảnh/video sản phẩm; buổi quá giờ chưa bắt đầu thì không gửi được (B1)                                        |
| LMS-39 | Xem & thanh toán học phí                          | P2       | Phụ huynh xem hợp đồng, đợt đóng                | Thanh toán, biên nhận, lịch sử giao dịch                                                                     |
| LMS-40 | Đăng ký khoá tiếp theo / tái đăng ký              | P2       | Gợi ý khóa, đánh dấu muốn học tiếp              | Đăng ký một chạm                                                                                             |
| LMS-42 | Soạn & sao chép giáo án                           | P2       | Sao chép khóa học                               | Chia sẻ giáo án giữa giáo viên (B16)                                                                         |
| LMS-43 | Báo cáo tiến độ học tập                           | P1       | —                                               | Thời gian học; lọc theo khóa trên giao diện                                                                  |
| LMS-44 | Phát hiện học viên có nguy cơ bỏ học              | P3       | Cảnh báo theo số buổi vắng                      | Điểm thấp, không hoạt động                                                                                   |
| LMS-45 | Báo cáo chất lượng giáo viên                      | P2       | Tỷ lệ hoàn thành, chuyên cần theo giáo viên     | Điểm hài lòng                                                                                                |
| LMS-46 | Ứng dụng di động / PWA cho học viên & phụ huynh   | P2       | Cài như ứng dụng (manifest)                     | Push, ngoại tuyến (B14)                                                                                      |
| LMS-49 | API / Webhook mở                                  | P2       | API key, API mở, webhook lead                   | Ngoài lead, khóa, lịch                                                                                       |
| LMS-50 | Sao lưu, bảo mật, tuân thủ NĐ 13/2023             | P1       | —                                               | Mã hóa dữ liệu trẻ em khi lưu; sao lưu tự động; rà soát NĐ 13; MFA quyền cao đã bỏ (D-050, NFR-03 không đạt) |
| WEB-02 | Giới thiệu 8-bit                                  | P1       | Khối giáo viên, đối tác, ảnh ở trang riêng      | Trang giới thiệu chưa gom đội ngũ, cơ sở vật chất, đối tác                                                   |
| WEB-03 | Danh mục chương trình đào tạo                     | P1       | Lọc theo mảng, tuổi, trình độ                   | Trang riêng từng mảng; lọc mới áp trên 50 khóa đầu                                                           |
| WEB-04 | Trang chi tiết khoá học                           | P1       | Học phí, lớp sắp mở, giáo viên, FAQ             | Lộ trình; giáo viên và FAQ riêng từng khóa                                                                   |
| WEB-07 | Thư viện ảnh / video hoạt động                    | P1       | Khối thư viện ảnh/video                         | Album; nhúng YouTube/TikTok                                                                                  |
| WEB-10 | Cuộc thi & sự kiện                                | P2       | Khối sự kiện; cuộc thi nội bộ                   | Đăng ký thi và công bố kết quả công khai                                                                     |
| WEB-14 | Đặt lịch học thử trực tuyến                       | P2       | Khung giờ, cơ sở, giữ chỗ                       | Chọn giáo viên; xác nhận và nhắc qua email (Q08)                                                             |
| WEB-15 | Đăng ký khoá học trực tuyến                       | P2       | Đăng ký từ lịch/khóa, tạo lead                  | Thông tin học viên đầy đủ, xác nhận đăng ký lớp                                                              |
| WEB-17 | Landing page chiến dịch                           | P2       | Trang lp- có form                               | A/B test                                                                                                     |
| WEB-19 | Popup / thanh thông báo khuyến mại                | P2       | Thanh thông báo theo thời gian                  | Popup theo trang, hành vi                                                                                    |
| WEB-20 | Bán bộ kit LEGO/robot, sách, quà                  | P3       | Danh mục bộ kit, sách                           | Giỏ hàng, mã giảm giá, thanh toán, đơn, vận chuyển                                                           |
| WEB-21 | Chuẩn SEO on-page                                 | P1       | —                                               | Tối ưu tốc độ chưa đánh giá; canonical/OG/JSON-LD mới có ở trang nội dung                                    |
| WEB-22 | Tích hợp tracking                                 | P1       | —                                               | TikTok Pixel, Search Console; tài khoản thật                                                                 |
| WEB-23 | Đăng ký nhận bản tin                              | P2       | Form đăng ký bản tin                            | Tích hợp email marketing/Zalo ZNS                                                                            |
| WEB-24 | Chia sẻ & liên kết mạng xã hội                    | P1       | Feed Fanpage                                    | Feed TikTok                                                                                                  |
| WEB-27 | Chế độ sáng/tối, truy cập                         | P3       | Chế độ sáng/tối                                 | Rà soát tương phản, cỡ chữ                                                                                   |
| WEB-29 | Thư viện media                                    | P1       | Upload, thư viện media                          | Nén ảnh tự động, phân thư mục                                                                                |
| WEB-32 | Quản lý form & dữ liệu gửi về                     | P1       | Xuất CSV lead                                   | reCAPTCHA                                                                                                    |
| WEB-33 | Bảo mật                                           | P1       | —                                               | TLS, sao lưu tự động, CSP                                                                                    |
| CRM-02 | Chuyển học viên giữa các cơ sở                    | P2       | Lịch sử chuyển cơ sở                            | Chuyển công nợ, hợp đồng                                                                                     |
| CRM-03 | Chuyển dữ liệu từ PSE ONE                         | P1       | —                                               | Cột PSE ONE (Q02); nhập lớp và học phí                                                                       |
| CRM-04 | Thu thập lead đa kênh                             | P1       | —                                               | Facebook, Messenger, Zalo, TikTok, hotline tự động                                                           |
| CRM-09 | Pipeline tuyển sinh dạng kanban                   | P1       | Kéo thả, đổi tên bước                           | Thêm/bớt bước                                                                                                |
| CRM-13 | Lịch sử tương tác 360°                            | P1       | Học phí, phản hồi, lịch học trên dòng thời gian | Cuộc gọi, tin nhắn, email (Q08)                                                                              |
| CRM-15 | Quản lý tệp đính kèm                              | P2       | Tệp đính kèm lead                               | Đính kèm cho hợp đồng, biên nhận, học viên; quét mã độc (B13)                                                |
| CRM-19 | Tích hợp AI Agent trả lời Fanpage                 | P3       | API mở nhận lead                                | Nhận hội thoại                                                                                               |
| CRM-20 | Kịch bản tự động hoá (Workflow)                   | P2       | Quy tắc tự giao việc, nhắc học phí              | Sinh nhật, học thử, tái đăng ký, hỏi ý kiến; gửi tin (Q08)                                                   |
| CRM-21 | Quản lý công việc & nhắc việc                     | P1       | Nhắc việc quá hạn                               | Thông báo khi được giao; email                                                                               |
| CRM-22 | Quản lý khiếu nại / phản hồi                      | P2       | Phiếu, trạng thái, ghi chú, hạn xử lý đặt tay   | Thời hạn chuẩn (SLA, B19)                                                                                    |
| CRM-23 | Khảo sát hài lòng (CSAT/NPS)                      | P3       | Khảo sát phụ huynh, NPS                         | Tự gửi sau buổi/khóa                                                                                         |
| CRM-24 | Quản lý đăng ký & hợp đồng                        | P1       | —                                               | Ký số/hợp đồng điện tử (mới ghi tên người ký)                                                                |
| CRM-25 | Bảng giá, gói học phí, ưu đãi                     | P1       | Gợi ý ưu đãi anh chị em, đóng sớm               | Combo, tự áp dụng                                                                                            |
| CRM-26 | Thu học phí & công nợ                             | P1       | Nhắc nợ trong ứng dụng                          | Tiền khi bảo lưu/chuyển lớp (Q04)                                                                            |
| CRM-28 | Đối soát thanh toán                               | P2       | Đối soát sao kê chuyển khoản                    | Đối soát cổng thanh toán (Q09)                                                                               |
| CRM-30 | Điểm danh & buổi học bù                           | P1       | —                                               | Bảo lưu số buổi chưa tính (Q04)                                                                              |
| CRM-32 | Quản lý thiết bị & kit học tập                    | P2       | Kho học cụ, mượn trả                            | Bảo trì, kiểm kê                                                                                             |
| CRM-33 | Hồ sơ giáo viên & nhân viên                       | P2       | Chức danh, phòng ban, ngày vào                  | Hợp đồng, chứng chỉ, lịch dạy                                                                                |
| CRM-34 | Chấm công, tính lương, hoa hồng tư vấn            | P2       | Chấm công, duyệt                                | Lương, hoa hồng (B11)                                                                                        |
| CRM-35 | KPI theo phòng ban                                | P2       | Chỉ tiêu và thực đạt theo cơ sở                 | KPI theo phòng ban, JD (B15)                                                                                 |
| CRM-39 | Báo cáo hiệu suất tư vấn viên                     | P1       | —                                               | Doanh thu theo người bị gán cứng null dù đã có F07                                                           |
| CRM-42 | Xuất báo cáo Excel/PDF, báo cáo định kỳ qua email | P2       | CSV phiếu thu, in/PDF KPI                       | Excel, gửi định kỳ qua email                                                                                 |
| CRM-45 | Ứng dụng di động / PWA cho nhân viên              | P2       | Cài như ứng dụng (manifest)                     | Màn hình và thao tác gọi trên di động chưa rà soát                                                           |
| CRM-46 | Import/Export dữ liệu & API                       | P1       | CSV lead, API mở, webhook                       | Nhập Google Sheets trực tiếp                                                                                 |
| CRM-47 | Sao lưu & bảo mật dữ liệu                         | P1       | —                                               | Sao lưu tự động, mã hóa bản sao lưu                                                                          |
| INT-06 | AI Agent trả lời Fanpage (dự kiến, chưa có)       | TBD      | API mở nhận lead                                | Cổng nhận hội thoại                                                                                          |
| INT-09 | Google Analytics 4, Tag Manager, Meta Pixel       | TBD      | —                                               | Tài khoản GA4/GTM/Pixel thật                                                                                 |
| INT-14 | CRM ⇄ LMS ⇄ Website                               | TBD      | —                                               | Lead tái đăng ký không trỏ thẳng tới hồ sơ cũ (unique index leads.student_id, B2b)                           |
| LMS-17 | Lớp học trực tuyến tích hợp                       | P3       | Liên kết lớp trực tuyến trên lịch học           | Tạo phòng Zoom/Meet, điểm danh tự động                                                                       |

## 8. Chưa triển khai (16 TODO, 7 BLOCKED)

| Mã     | Chức năng                                              | Priority | Trạng thái | Còn thiếu                                                                      |
| ------ | ------------------------------------------------------ | -------- | ---------- | ------------------------------------------------------------------------------ |
| LMS-05 | Bán khoá học online tự học                             | P3       | TODO       | Bán và học khóa online                                                         |
| LMS-15 | Hướng dẫn lắp ráp LEGO/robot từng bước                 | P2       | TODO       | Hướng dẫn lắp ráp từng bước                                                    |
| LMS-22 | Trình soạn thảo code (Python/JS) chạy trên trình duyệt | P3       | TODO       | Trình soạn thảo code                                                           |
| LMS-23 | Mô phỏng robot / lập trình khối cho robot              | P3       | TODO       | Mô phỏng robot                                                                 |
| LMS-24 | Trợ lý AI cho học viên                                 | P3       | TODO       | Trợ lý AI                                                                      |
| WEB-16 | Thanh toán học phí online                              | P2       | TODO       | Thanh toán online                                                              |
| WEB-18 | Chat widget & chatbot                                  | P2       | TODO       | Chat widget/chatbot                                                            |
| WEB-26 | Đa ngôn ngữ Việt/Anh                                   | P3       | TODO       | Đa ngôn ngữ                                                                    |
| CRM-16 | Tích hợp tổng đài / click-to-call                      | P2       | TODO       | Tổng đài                                                                       |
| CRM-18 | Hộp thư hợp nhất                                       | P2       | TODO       | Hộp thư hợp nhất                                                               |
| CRM-27 | Xuất hoá đơn điện tử                                   | P2       | TODO       | Hóa đơn điện tử                                                                |
| INT-02 | VNPay / MoMo / ZaloPay / VietQR                        | TBD      | TODO       | Cổng thanh toán (Q09)                                                          |
| INT-07 | Zoom / Google Meet                                     | TBD      | TODO       | Zoom/Meet                                                                      |
| INT-10 | Google Workspace (Calendar, Sheets, Drive)             | TBD      | TODO       | Google Workspace                                                               |
| INT-11 | Hoá đơn điện tử (VNPT/Viettel/MISA...)                 | TBD      | TODO       | Hóa đơn điện tử/MISA                                                           |
| INT-12 | Tổng đài/VoIP (nếu dùng)                               | TBD      | TODO       | VoIP                                                                           |
| LMS-47 | An toàn trẻ em                                         | P1       | BLOCKED    | Kiểm duyệt, giới hạn chia sẻ, đồng ý phụ huynh (chờ Q07/D05)                   |
| CRM-17 | Gửi SMS / Zalo ZNS / Email hàng loạt                   | P1       | BLOCKED    | SMS/Zalo ZNS/email hàng loạt (chờ Q08); thông báo lớp trong app không thay thế |
| INT-01 | PSE ONE – phần mềm quản lý trung tâm (đang dùng)       | TBD      | BLOCKED    | Export/API PSE (Q02)                                                           |
| INT-03 | Facebook Fanpage, Messenger, Lead Ads                  | TBD      | BLOCKED    | Meta (Q08)                                                                     |
| INT-04 | Zalo OA / ZNS                                          | TBD      | BLOCKED    | Zalo OA/ZNS (Q08)                                                              |
| INT-05 | TikTok (kênh Thầy Đức 8-bit)                           | TBD      | BLOCKED    | TikTok (Q08)                                                                   |
| INT-13 | Dịch vụ gửi email (SendGrid/Amazon SES...)             | TBD      | BLOCKED    | Nhà cung cấp email (Q08)                                                       |

## 9. Vấn đề và blocker

### Chờ bên ngoài hoặc PO

| Mã                 | Cần                                       | Chặn                                             |
| ------------------ | ----------------------------------------- | ------------------------------------------------ |
| Q07/D05 (Critical) | Chính sách dữ liệu trẻ em                 | LMS-47, LMS-50, ảnh trẻ em, dùng dữ liệu thật    |
| Q02 (Critical)     | Export/API PSE ONE                        | CRM-03, INT-01                                   |
| Q08                | Email, SMS, Zalo OA/ZNS, Meta, TikTok     | CRM-17, LMS-35, CRM-04, nhắc lịch ngoài ứng dụng |
| Q04/Q05            | Chính sách học vụ, bảng giá               | CRM-25, 26, 30                                   |
| Q09                | Cổng thanh toán                           | INT-02, WEB-16, WEB-20                           |
| B1–B16             | Câu hỏi trong `BLOCKERS_AND_DECISIONS.md` | Xem file đó                                      |

Quyết định chờ xác nhận: D-017, D-018, D-019, D-021, D-026, D-049, D-051, D-052, D-053, D-055.

### Rủi ro

| Mức        | Vấn đề                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| Cao        | Mã đợt tự động chưa biên dịch; fixture test cũ thiếu trường mới sẽ đỏ                                                      |
| Cao        | 13 migration viết tay chưa áp dụng, chưa đối chiếu bằng `prisma migrate diff`; `ALTER TYPE … ADD VALUE` cần PostgreSQL 12+ |
| Cao        | API mở (`/api/v1/open/*`, bỏ kiểm tra Origin) và webhook chưa qua security review                                          |
| Cao        | B1: buổi quên bấm "Bắt đầu" mất khỏi chuyên cần, chứng chỉ, báo cáo                                                        |
| Cao        | NFR-03 không đạt (MFA đã bỏ, D-050); chưa TLS, mã hóa dữ liệu trẻ em, sao lưu tự động                                      |
| Trung bình | Lỗi quyền ghi ở bản trước (ADMISSIONS không ghi danh được; MARKETING lỗi thẻ học phí) chưa kiểm lại                        |

## 10. Task tiếp theo

1. Áp dụng migration trên DB mới, sinh Prisma client, `typecheck`, `build`; sửa lỗi.
2. `lint`, unit, integration, E2E; sửa fixture cũ.
3. Security review API mở, webhook, tải tệp, tra cứu công khai.
4. Commit sau khi xanh và được phép.
5. Chuyển UNVERIFIED sang DONE theo bằng chứng; chấm lại module và lớp kỹ thuật.
6. Trả lời B1–B16, Q02, Q07, Q08; sau đó làm tiếp PARTIAL.

## Phạm vi và độ tin cậy của lần đánh giá

- Nguồn: yêu cầu `[SOURCE]` trong PRD, bảng đợt 1–8 trong `AUTONOMOUS_TASK_QUEUE.md`, kiểm tra điểm bằng tìm kiếm trong contracts, route, trang web và worker.
- **Không đọc toàn bộ mã mới.** Ranh giới UNVERIFIED/PARTIAL là đánh giá, không phải công cụ đo.
- Mã không bị đợt tự động chạm tới giữ nguyên trạng thái của bản trước.
- Không sửa mã nguồn, không chạy test, lint, typecheck, build.
