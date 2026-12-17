# FutureTech — Báo cáo tiến độ triển khai mã nguồn

Cập nhật: **2026-12-17** · Branch `test/p1-verification` · Commit `faa4bc7` cộng thay đổi chưa commit (hoàn tất P1). Chấm lại 14 mã P1 UNVERIFIED cuối cùng sau khi viết test màn hình.

## Cách chấm

- `DONE` = mã đủ phạm vi PRD, có test tự động đạt cho hành vi server (integration: luồng chính, quyền, phạm vi cơ sở) **và** cho màn hình (E2E hoặc component test). 26 mã DONE cũ được chấm theo quy tắc trước đó (đã qua biên dịch trước đợt tự động). **Không** có nghĩa đã UAT hay sẵn sàng Production.
- `UNVERIFIED` = mã viết ở đợt tự động, đủ phạm vi PRD theo đánh giá; chưa UAT, phần lớn chưa có test riêng. Không tính vào DONE.
- `PARTIAL` = có mã nhưng thiếu khả năng PRD yêu cầu.
- `TODO` = chưa có mã cho phạm vi đó. `BLOCKED` = chờ bên ngoài hoặc PO.
- Đơn vị: 143 mã (129 chức năng + 14 INT). Priority, work package lấy từ `IMPLEMENTATION_PLAN_FutureTech.md`.
- Bằng chứng: yêu cầu `[SOURCE]` trong PRD, nhật ký đợt 9–18 và D-065, tìm kiếm trong contracts, schema, route, trang web. **Không đọc toàn bộ mã.**
- 26 mã DONE cũ giữ nguyên; toàn bộ integration (345) và E2E (34/36 đạt) chạy lại đều xanh, trừ curriculum ×2 do môi trường (dưới).
- Đợt kiểm chứng P1 (2026-12-17): thêm 31 integration test và 1 E2E (2 project). Kết quả: format, lint 10/10, typecheck 10/10, unit (backend-core 26 file, web 20 file, api 7, ui 1 file), build 6/6 đạt; integration api 345/345 trên DB tạm `futuretech_p1v`; E2E trên DB tạm `futuretech_e2e_p1v`, cổng web 3100 (3000 bị một ứng dụng khác giữ): 34 passed, 2 skipped, 2 failed (`curriculum.spec`: kho lưu trữ chỉ nhận CORS từ `APP_ORIGIN` cổng 3000, chưa kiểm được).
- Đợt hoàn tất P1 (2026-12-17): component test cho 14 màn P1 (`apps/web/src/features/{crm/crm-p1,integrations/developer,site/form-data,site/public-pages,cms/media-library,assessment/lms-p1}.test.tsx`, thêm vào `integrations.test.tsx`); integration test cho điểm theo chương (LMS-29), tự cấp chứng chỉ khi hoàn thành (LMS-33), phạm vi cơ sở khi gắn trẻ vào ảnh (LMS-47); unit test gửi webhook thành công có chữ ký (CRM-46, giả lập DNS và HTTPS vì thiết kế cấm gửi tới máy nội bộ). Kết quả: format, lint 10/10, typecheck 10/10, unit (backend-core 250, web 165, api 7, ui 3), build 6/6 đạt; integration api 349/349, database, worker đạt trên DB tạm; E2E trên DB tạm, cổng web 3005 (khớp `APP_ORIGIN` của kho lưu trữ): 36 passed, 2 skipped, 0 failed, gồm cả `curriculum.spec`.
- Giới hạn còn lại của 14 mã: CRM-46 chưa gửi tới webhook hay Google Sheets thật; WEB-32 chưa chạy với khóa reCAPTCHA thật; WEB-07, WEB-24 chỉ kiểm địa chỉ nhúng, không tải YouTube, TikTok, Facebook thật; LMS-47 vẫn cần luật sư rà soát (Q07) trước dữ liệu thật.
- Đổi sau D-065: CRM-26 PARTIAL → UNVERIFIED (gợi ý hoàn phí, giới hạn bảo lưu); INT-14 PARTIAL → UNVERIFIED (lead tái đăng ký trỏ thẳng hồ sơ cũ); LMS-47 BLOCKED → UNVERIFIED (bản ghi đồng ý của phụ huynh, vẫn cần luật sư rà soát). Các mã khác chỉ đổi ghi chú.

## 1. Tổng tiến độ

| Chỉ số                           | Giá trị            | Lần trước |
| -------------------------------- | ------------------ | --------- |
| Requirement DONE, toàn dự án     | **57/143 = 39,9%** | 43/143    |
| Requirement DONE, P1 (MVP)       | **57/76 = 75,0%**  | 43/76     |
| DONE + UNVERIFIED, toàn dự án    | 91/143 = 63,6%     | 91/143    |
| DONE + UNVERIFIED, P1            | 57/76 = 75,0%      | 57/76     |
| Requirement đã có mã, toàn dự án | 126/143 = 88,1%    | 126/143   |
| Requirement đã có mã, P1         | 75/76 = 98,7%      | 75/76     |
| Task phát triển DONE, toàn plan  | 35/87 = 40,2%      | 35/87     |

14 mã P1 lên DONE nhờ test màn hình mới. P1 không còn mã UNVERIFIED; 19 mã P1 còn lại là 18 PARTIAL và 1 BLOCKED (mục 7, 8), phần lớn chờ tài khoản bên ngoài hoặc PO. Chưa mã nào qua UAT.

## 2. Theo priority và hệ thống

| Phạm vi     | Tổng | DONE | UNVERIFIED | PARTIAL | TODO | BLOCKED | DONE  | DONE + UNVERIFIED |
| ----------- | ---- | ---- | ---------- | ------- | ---- | ------- | ----- | ----------------- |
| Toàn dự án  | 143  | 57   | 34         | 35      | 11   | 6       | 39,9% | 63,6%             |
| P1          | 76   | 57   | 0          | 18      | 0    | 1       | 75,0% | 75,0%             |
| P2          | 39   | 0    | 26         | 10      | 3    | 0       | 0,0%  | 66,7%             |
| P3          | 14   | 0    | 5          | 5       | 4    | 0       | 0,0%  | 35,7%             |
| TBD         | 14   | 0    | 3          | 2       | 4    | 5       | 0,0%  | 21,4%             |
| Website     | 33   | 18   | 8          | 6       | 1    | 0       | 54,5% | 78,8%             |
| CRM         | 47   | 18   | 10         | 16      | 2    | 1       | 38,3% | 59,6%             |
| LMS         | 49   | 21   | 13         | 11      | 4    | 0       | 42,9% | 69,4%             |
| Integration | 14   | 0    | 3          | 2       | 4    | 5       | 0,0%  | 21,4%             |

## 3. Theo phase và work package

| Phase | Tên                        | Task phát triển DONE | Tổng | DONE | UNVERIFIED | PARTIAL | TODO | BLOCKED |
| ----- | -------------------------- | -------------------- | ---- | ---- | ---------- | ------- | ---- | ------- |
| F00   | Bootstrap                  | 8/8                  | 0    | 0    | 0          | 0       | 0    | 0       |
| F01   | Identity, tổ chức, bảo mật | 2/4                  | 10   | 6    | 0          | 4       | 0    | 0       |
| F02   | Hồ sơ học viên, phụ huynh  | 2/4                  | 3    | 3    | 0          | 0       | 0    | 0       |
| F03   | CRM tuyển sinh             | 2/4                  | 10   | 6    | 0          | 4       | 0    | 0       |
| F04   | Website, CMS               | 1/4                  | 18   | 17   | 0          | 1       | 0    | 0       |
| F05   | Chương trình, học liệu     | 4/4                  | 5    | 3    | 0          | 2       | 0    | 0       |
| F06   | Học vụ, lịch, điểm danh    | 4/4                  | 6    | 3    | 0          | 3       | 0    | 0       |
| F07   | Học phí, hợp đồng          | 4/4                  | 3    | 1    | 0          | 2       | 0    | 0       |
| F08   | Giảng dạy tại lớp          | 4/4                  | 4    | 4    | 0          | 0       | 0    | 0       |
| F09   | Bài tập, chứng chỉ         | 1/4                  | 5    | 5    | 0          | 0       | 0    | 0       |
| F10   | Cổng phụ huynh, thông báo  | 1/4                  | 4    | 2    | 0          | 1       | 0    | 1       |
| F11   | Migration, liên thông      | 1/4                  | 4    | 3    | 0          | 1       | 0    | 0       |
| F12   | Báo cáo, pilot P1          | 1/4                  | 4    | 4    | 0          | 0       | 0    | 0       |
| F21   | Kho, HR, lương, KPI        | 0/4                  | 4    | 0    | 2          | 2       | 0    | 0       |
| F22   | CRM mở rộng                | 0/4                  | 12   | 0    | 7          | 3       | 2    | 0       |
| F23   | Website mở rộng            | 0/4                  | 10   | 0    | 7          | 2       | 1    | 0       |
| F24   | LMS mở rộng                | 0/4                  | 13   | 0    | 10         | 3       | 0    | 0       |
| F31   | LMS nâng cao               | 0/4                  | 8    | 0    | 3          | 1       | 4    | 0       |
| F32   | CRM/website nâng cao       | 0/4                  | 6    | 0    | 2          | 4       | 0    | 0       |
| I00   | Integration track          | 0/7                  | 14   | 0    | 3          | 2       | 4    | 5       |

## 4. Quy mô mã

- API: 307 route trong `apps/api/src` (đếm decorator).
- Database: 84 model, 41 thư mục migration.

## 5. Đã hoàn thành (57)

14 mã cuối bảng lên DONE trong đợt hoàn tất P1 (component test cho màn hình, thêm integration test cho phần server còn thiếu). 17 mã trước đó lên DONE trong đợt kiểm chứng P1; test tương ứng ở `apps/api/test/{crm-p1,website-p1}.int-spec.ts`, các spec assessment, billing, notifications, reports, teaching và `tests/e2e/website-pages.spec.ts`.

| Mã     | Chức năng                                                 | Priority |
| ------ | --------------------------------------------------------- | -------- |
| LMS-01 | Chế độ giảng bài trên lớp (trình chiếu)                   | P1       |
| LMS-02 | Bài giảng gắn với lớp và lịch dạy                         | P1       |
| LMS-03 | Học liệu dùng chung nhiều cơ sở                           | P1       |
| LMS-07 | Tài khoản phụ huynh liên kết con                          | P1       |
| LMS-09 | Phân quyền                                                | P1       |
| LMS-11 | Cây chương trình: Chương trình → Khoá → Chương → Bài      | P1       |
| LMS-14 | Thư viện học liệu dùng chung                              | P1       |
| LMS-20 | Điểm danh buổi học                                        | P1       |
| LMS-27 | Bài tập & bài kiểm tra                                    | P1       |
| LMS-41 | Bảng điều khiển giáo viên                                 | P1       |
| LMS-48 | Tích hợp CRM & Website                                    | P1       |
| WEB-05 | Lịch khai giảng                                           | P1       |
| WEB-13 | Form đăng ký tư vấn / học thử                             | P1       |
| WEB-25 | Responsive                                                | P1       |
| WEB-30 | Phân quyền quản trị                                       | P1       |
| WEB-31 | Quản lý menu, footer, cấu hình chung                      | P1       |
| CRM-01 | Quản lý đa cơ sở                                          | P1       |
| CRM-06 | Chống trùng lead                                          | P1       |
| CRM-10 | Lý do thất bại                                            | P1       |
| CRM-12 | Hồ sơ phụ huynh – học viên                                | P1       |
| CRM-29 | Quản lý lớp, lịch, phòng, giáo viên                       | P1       |
| CRM-31 | Chuyển lớp, bảo lưu, nghỉ học                             | P1       |
| CRM-38 | Dashboard điều hành                                       | P1       |
| CRM-41 | Báo cáo tài chính                                         | P1       |
| CRM-43 | Phân quyền theo vai trò & cơ sở                           | P1       |
| CRM-44 | Nhật ký hoạt động (audit log)                             | P1       |
| LMS-08 | Tài khoản học viên không cần email                        | P1       |
| LMS-21 | Nhúng / liên kết phần mềm học coding & robotics bên ngoài | P1       |
| LMS-26 | Ngân hàng câu hỏi                                         | P1       |
| LMS-38 | Theo dõi tiến độ & kết quả của con                        | P1       |
| LMS-43 | Báo cáo tiến độ học tập                                   | P1       |
| WEB-01 | Trang chủ                                                 | P1       |
| WEB-03 | Danh mục chương trình đào tạo                             | P1       |
| WEB-04 | Trang chi tiết khoá học                                   | P1       |
| WEB-06 | Tin tức / Blog                                            | P1       |
| WEB-09 | Cảm nhận phụ huynh / học viên                             | P1       |
| WEB-22 | Tích hợp tracking                                         | P1       |
| WEB-28 | Quản lý trang, bài viết, banner                           | P1       |
| CRM-08 | Theo dõi nguồn & UTM                                      | P1       |
| CRM-11 | Quản lý lịch học thử                                      | P1       |
| CRM-26 | Thu học phí & công nợ                                     | P1       |
| CRM-39 | Báo cáo hiệu suất tư vấn viên                             | P1       |
| CRM-40 | Báo cáo hiệu quả kênh/chiến dịch                          | P1       |
| LMS-25 | Nộp & chấm dự án                                          | P1       |
| LMS-29 | Sổ điểm & nhận xét                                        | P1       |
| LMS-33 | Chứng chỉ điện tử                                         | P1       |
| LMS-37 | Nhật ký học tập gửi phụ huynh                             | P1       |
| LMS-47 | An toàn trẻ em                                            | P1       |
| WEB-02 | Giới thiệu 8-bit                                          | P1       |
| WEB-07 | Thư viện ảnh / video hoạt động                            | P1       |
| WEB-12 | Liên hệ & bản đồ                                          | P1       |
| WEB-24 | Chia sẻ & liên kết mạng xã hội                            | P1       |
| WEB-29 | Thư viện media                                            | P1       |
| WEB-32 | Quản lý form & dữ liệu gửi về                             | P1       |
| CRM-05 | Phân phối lead tự động                                    | P1       |
| CRM-14 | Gắn thẻ & phân nhóm                                       | P1       |
| CRM-46 | Import/Export dữ liệu & API                               | P1       |

## 6. Chờ xác minh (34 mã UNVERIFIED)

| Mã     | Chức năng                                       | Priority | Đã viết                                                 | Lưu ý                                      |
| ------ | ----------------------------------------------- | -------- | ------------------------------------------------------- | ------------------------------------------ |
| LMS-04 | Dự phòng khi mạng yếu                           | P2       | Tải trang bài giảng kèm tệp đính kèm, video             | Chưa thử mất mạng thật                     |
| LMS-10 | Hồ sơ năng lực học viên                         | P2       | Huy hiệu, chứng chỉ, dự án, khóa đã hoàn thành          | —                                          |
| LMS-15 | Hướng dẫn lắp ráp LEGO/robot từng bước          | P2       | Ảnh từng bước, danh sách linh kiện                      | Không có hình 3D                           |
| LMS-28 | Rubric chấm dự án                               | P2       | Rubric mẫu theo khóa, có số bản                         | —                                          |
| LMS-30 | Cuộc thi trực tuyến                             | P3       | Nhiều vòng, chấm, công bố kết quả                       | —                                          |
| LMS-32 | Nhiệm vụ & chuỗi ngày học                       | P3       | Chuỗi tuần, nhiệm vụ tuần                               | —                                          |
| LMS-34 | Tra cứu & xác thực chứng chỉ công khai          | P2       | Trang tra cứu chứng chỉ công khai                       | —                                          |
| LMS-36 | Diễn đàn / hỏi đáp theo lớp                     | P2       | Hỏi đáp theo lớp, ẩn bài, báo trả lời                   | —                                          |
| LMS-40 | Đăng ký khoá tiếp theo / tái đăng ký            | P2       | Gợi ý khóa, đăng ký một chạm chờ học vụ duyệt           | D-059                                      |
| LMS-44 | Phát hiện học viên có nguy cơ bỏ học            | P3       | Cảnh báo vắng, điểm thấp, bỏ bài                        | Ngưỡng D-057 chờ xác nhận                  |
| LMS-45 | Báo cáo chất lượng giáo viên                    | P2       | Hoàn thành, chuyên cần, hài lòng theo giáo viên         | D-057                                      |
| LMS-46 | Ứng dụng di động / PWA cho học viên & phụ huynh | P2       | Cài như ứng dụng, thông báo đẩy                         | Push chưa chạy với khóa VAPID thật         |
| LMS-49 | API / Webhook mở                                | P2       | API key, API mở, webhook                                | Chưa security review                       |
| WEB-08 | Sản phẩm học viên                               | P2       | Sản phẩm học viên, duyệt đăng                           | Chỉ gắn trẻ đã đồng ý (Q07, D-065)         |
| WEB-10 | Cuộc thi & sự kiện                              | P2       | Trang cuộc thi, đăng ký, kết quả                        | —                                          |
| WEB-11 | Tuyển dụng                                      | P2       | Tin tuyển dụng, form ứng tuyển, xử lý hồ sơ             | Tự xóa hồ sơ sau 365 ngày (B18, D-065)     |
| WEB-15 | Đăng ký khoá học trực tuyến                     | P2       | Chọn lớp, thông tin học viên, ghi nhận đăng ký          | Chỗ giữ sau khi nhân viên xác nhận         |
| WEB-17 | Landing page chiến dịch                         | P2       | Landing page, UTM, A/B test                             | A/B chỉ đếm lead                           |
| WEB-18 | Chat widget & chatbot                           | P2       | Nút chat Messenger/Zalo, gọi hotline                    | Chatbot AI là tùy chọn về sau theo PRD     |
| WEB-19 | Popup / thanh thông báo khuyến mại              | P2       | Popup theo thời gian, trang, cuộn, rời trang            | Rời trang chỉ nhận trên máy có chuột       |
| WEB-27 | Chế độ sáng/tối, truy cập                       | P3       | Sáng/tối, cỡ chữ, sửa tương phản                        | Mới kiểm tương phản token màu              |
| CRM-02 | Chuyển học viên giữa các cơ sở                  | P2       | Lịch sử chuyển; công nợ, hợp đồng đi theo               | D-059                                      |
| CRM-07 | Chấm điểm & phân loại lead                      | P2       | Chấm điểm lead theo quy tắc                             | Công thức chưa duyệt                       |
| CRM-15 | Quản lý tệp đính kèm                            | P2       | Tệp đính kèm hợp đồng, biên nhận, học viên, nhân viên   | Không quét mã độc                          |
| CRM-20 | Kịch bản tự động hoá (Workflow)                 | P2       | Nhắc học thử, sinh nhật, học phí, tái đăng ký, khảo sát | Chỉ trong ứng dụng                         |
| CRM-22 | Quản lý khiếu nại / phản hồi                    | P2       | Phiếu, trạng thái, hạn mặc định 48 giờ                  | D-061                                      |
| CRM-23 | Khảo sát hài lòng (CSAT/NPS)                    | P3       | Mời khảo sát khi xong khóa, điểm, NPS                   | —                                          |
| CRM-32 | Quản lý thiết bị & kit học tập                  | P2       | Mượn trả, bảo trì, kiểm kê                              | —                                          |
| CRM-33 | Hồ sơ giáo viên & nhân viên                     | P2       | Hợp đồng, chứng chỉ, lịch dạy                           | —                                          |
| CRM-36 | Quản lý chiến dịch                              | P2       | Ngân sách, kết quả, doanh thu, ROI                      | —                                          |
| CRM-45 | Ứng dụng di động / PWA cho nhân viên            | P2       | Xem lead, gọi, ghi chú, điểm danh; cài như ứng dụng     | Chưa rà soát trên điện thoại thật          |
| INT-08 | Phần mềm học coding & robotics bên ngoài        | TBD      | Mở liên kết từ bài học                                  | SSO chỉ khi phần mềm hỗ trợ                |
| INT-09 | Google Analytics 4, Tag Manager, Meta Pixel     | TBD      | GA4, GTM, Meta Pixel                                    | Cần tài khoản thật                         |
| INT-14 | CRM ⇄ LMS ⇄ Website                             | TBD      | Một hồ sơ học viên; lead tái đăng ký trỏ thẳng hồ sơ cũ | B2b (D-065); lead cũ được điền bù liên kết |

## 7. Đang triển khai (35 mã PARTIAL)

| Mã     | Chức năng                                         | Priority | Còn thiếu                                                                      |
| ------ | ------------------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| LMS-06 | Đăng ký/đăng nhập                                 | P1       | Google, OTP, tự đăng ký, SSO với website                                       |
| LMS-12 | Lộ trình học theo cấp độ & độ tuổi                | P1       | Điều kiện mở khóa mới chỉ cảnh báo                                             |
| LMS-13 | Bài học đa định dạng                              | P1       | SCORM/H5P                                                                      |
| LMS-16 | Chế độ ghi danh                                   | P1       | Ghi danh tự do, trả phí; thời hạn truy cập                                     |
| LMS-17 | Lớp học trực tuyến tích hợp                       | P3       | Mới gắn liên kết; chưa tạo phòng Zoom/Meet                                     |
| LMS-18 | Lịch học & nhắc lịch                              | P1       | Có xuất .ics; chưa đồng bộ Google Calendar, chưa nhắc qua email/Zalo           |
| LMS-31 | Điểm, huy hiệu, cấp độ, bảng xếp hạng             | P2       | Một thang điểm chung, chưa theo lứa tuổi (B9)                                  |
| LMS-35 | Thông báo & tin nhắn                              | P1       | Email, Zalo (Q08)                                                              |
| LMS-39 | Xem & thanh toán học phí                          | P2       | Thanh toán (Q09); mới xem hợp đồng, đợt đóng, giao dịch                        |
| LMS-42 | Soạn & sao chép giáo án                           | P2       | Giáo viên chia sẻ giáo án với nhau (B16)                                       |
| LMS-50 | Sao lưu, bảo mật, tuân thủ NĐ 13/2023             | P1       | Mã hóa volume máy chủ (D-065) chưa cấu hình; luật sư rà soát NĐ 13             |
| WEB-14 | Đặt lịch học thử trực tuyến                       | P2       | Tự gửi xác nhận, nhắc lịch cho phụ huynh (Q08)                                 |
| WEB-20 | Bán bộ kit LEGO/robot, sách, quà                  | P3       | Giỏ hàng, mã giảm giá, thanh toán, đơn, vận chuyển                             |
| WEB-21 | Chuẩn SEO on-page                                 | P1       | Chưa đo, tối ưu Core Web Vitals                                                |
| WEB-23 | Đăng ký nhận bản tin                              | P2       | Tích hợp email marketing/Zalo ZNS (Q08)                                        |
| WEB-26 | Đa ngôn ngữ Việt/Anh                              | P3       | Mới dịch website công khai, đăng nhập, lỗi; các cổng chưa dịch                 |
| WEB-33 | Bảo mật                                           | P1       | TLS chưa cấu hình (nginx chỉ nghe 8080), CSP cho script, bản sao lưu ngoài máy |
| CRM-03 | Chuyển dữ liệu từ PSE ONE                         | P1       | Cột PSE ONE (Q02); nhập lớp, học phí                                           |
| CRM-04 | Thu thập lead đa kênh                             | P1       | Facebook, Messenger, Zalo, TikTok, hotline tự động                             |
| CRM-09 | Pipeline tuyển sinh dạng kanban                   | P1       | Đổi tên, ẩn bước; chưa thêm được bước                                          |
| CRM-13 | Lịch sử tương tác 360°                            | P1       | Cuộc gọi, tin nhắn, email mới ghi tay; chưa tự vào dòng thời gian (Q08)        |
| CRM-16 | Tích hợp tổng đài / click-to-call                 | P2       | Có bấm gọi (tel:) và ghi tay cuộc gọi; chưa gọi qua tổng đài, ghi âm           |
| CRM-19 | Tích hợp AI Agent trả lời Fanpage                 | P3       | API mở nhận lead; chưa có cổng nhận hội thoại                                  |
| CRM-21 | Quản lý công việc & nhắc việc                     | P1       | Thông báo qua email (Q08)                                                      |
| CRM-24 | Quản lý đăng ký & hợp đồng                        | P1       | Hợp đồng điện tử/ký số                                                         |
| CRM-25 | Bảng giá, gói học phí, ưu đãi                     | P1       | Gói combo, tự áp dụng ưu đãi                                                   |
| CRM-28 | Đối soát thanh toán                               | P2       | Đối soát cổng thanh toán (Q09)                                                 |
| CRM-30 | Điểm danh & buổi học bù                           | P1       | Đã giới hạn 2 lần bảo lưu; số buổi được giữ khi bảo lưu chưa tính              |
| CRM-34 | Chấm công, tính lương, hoa hồng tư vấn            | P2       | Lương, hoa hồng làm ngoài hệ thống (B11, D-065); mới chấm công                 |
| CRM-35 | KPI theo phòng ban                                | P2       | KPI theo phòng ban, JD (B15)                                                   |
| CRM-37 | Chương trình giới thiệu (referral)                | P3       | Mã giới thiệu, thưởng tự động; mới ghi tay (hạ từ UNVERIFIED)                  |
| CRM-42 | Xuất báo cáo Excel/PDF, báo cáo định kỳ qua email | P2       | Đã có Excel; chưa gửi báo cáo định kỳ qua email                                |
| CRM-47 | Sao lưu & bảo mật dữ liệu                         | P1       | Mã hóa volume máy chủ (D-065) chưa cấu hình; bản sao ngoài máy                 |
| INT-06 | AI Agent trả lời Fanpage (dự kiến, chưa có)       | TBD      | Cổng nhận hội thoại                                                            |
| INT-10 | Google Workspace (Calendar, Sheets, Drive)        | TBD      | Đồng bộ Calendar, Drive; mới có .ics và nhập link CSV Sheets                   |

## 8. Chưa triển khai (11 TODO, 6 BLOCKED)

| Mã     | Chức năng                                              | Priority | Trạng thái | Còn thiếu                                         |
| ------ | ------------------------------------------------------ | -------- | ---------- | ------------------------------------------------- |
| LMS-05 | Bán khoá học online tự học                             | P3       | TODO       | Bán và học khóa online                            |
| LMS-22 | Trình soạn thảo code (Python/JS) chạy trên trình duyệt | P3       | TODO       | Trình soạn thảo code                              |
| LMS-23 | Mô phỏng robot / lập trình khối cho robot              | P3       | TODO       | Mô phỏng robot                                    |
| LMS-24 | Trợ lý AI cho học viên                                 | P3       | TODO       | Trợ lý AI                                         |
| WEB-16 | Thanh toán học phí online                              | P2       | TODO       | Thanh toán online (Q09)                           |
| CRM-18 | Hộp thư hợp nhất                                       | P2       | TODO       | Hộp thư hợp nhất                                  |
| CRM-27 | Xuất hoá đơn điện tử                                   | P2       | TODO       | Hóa đơn điện tử (mới có xuất phiếu thu CSV/Excel) |
| INT-02 | VNPay / MoMo / ZaloPay / VietQR                        | TBD      | TODO       | Cổng thanh toán (Q09)                             |
| INT-07 | Zoom / Google Meet                                     | TBD      | TODO       | Zoom/Meet                                         |
| INT-11 | Hoá đơn điện tử (VNPT/Viettel/MISA...)                 | TBD      | TODO       | Nhà cung cấp hóa đơn điện tử                      |
| INT-12 | Tổng đài/VoIP (nếu dùng)                               | TBD      | TODO       | Tổng đài/VoIP                                     |
| CRM-17 | Gửi SMS / Zalo ZNS / Email hàng loạt                   | P1       | BLOCKED    | SMS, Zalo ZNS, email hàng loạt (Q08)              |
| INT-01 | PSE ONE – phần mềm quản lý trung tâm (đang dùng)       | TBD      | BLOCKED    | Export/API PSE ONE (Q02)                          |
| INT-03 | Facebook Fanpage, Messenger, Lead Ads                  | TBD      | BLOCKED    | Tài khoản Meta (Q08)                              |
| INT-04 | Zalo OA / ZNS                                          | TBD      | BLOCKED    | Zalo OA/ZNS (Q08)                                 |
| INT-05 | TikTok (kênh Thầy Đức 8-bit)                           | TBD      | BLOCKED    | TikTok lead form (Q08); phần nhúng video đã có    |
| INT-13 | Dịch vụ gửi email (SendGrid/Amazon SES...)             | TBD      | BLOCKED    | Nhà cung cấp email (Q08)                          |

## 9. Vấn đề và rủi ro

| Mức        | Vấn đề                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cao        | Security review API mở, webhook, tệp, nhập .xlsx/Sheets, mã đăng nhập học viên do agent làm (2026-12-17, sửa 2 điểm); chưa có review độc lập                                                                 |
| Cao        | Chưa TLS, chưa mã hóa dữ liệu trẻ em; MFA đã bỏ (D-050, NFR-03 không đạt)                                                                                                                                    |
| Cao        | `npm audit`: còn 22 lỗ hổng mức vừa, không còn mức cao                                                                                                                                                       |
| Trung bình | P1 đã có test server và màn hình; P2, P3 phần lớn chưa có test riêng                                                                                                                                         |
| Đã sửa     | "Hôm nay" theo ngày UTC ở gợi ý ưu đãi, lịch công khai, lớp và bảng giá trên trang khóa học, hạn mặc định phiếu hỗ trợ; gợi ý ưu đãi còn bỏ sót ưu đãi hết hạn đúng hôm nay. Dùng chung `vn-day.ts`, có test |
| Đã sửa     | Báo cáo kênh (CRM-40) bỏ sót chi phí của chiến dịch bắt đầu đúng ngày cuối kỳ báo cáo (so ngày `@db.Date` với mốc giờ Việt Nam); đã sửa và có test                                                           |

Câu hỏi đang chờ PO và bên ngoài: `BLOCKERS_AND_DECISIONS.md`. Vài câu (B4, B5, B8, B19, Q10) đã được D-061, D-062 trả lời.

## 10. Task tiếp theo

1. UAT theo `UAT_CHECKLIST.md`.
2. Trả lời câu hỏi trong `BLOCKERS_AND_DECISIONS.md` (Q02, Q07, Q08, Q09) để gỡ 18 mã P1 PARTIAL và 1 BLOCKED.
3. Làm phần P1 PARTIAL không phụ thuộc bên ngoài: CRM-09 (thêm bước pipeline), CRM-25 (gói combo, tự áp ưu đãi), CRM-30 (số buổi giữ khi bảo lưu), LMS-12 (chặn theo điều kiện mở khóa), LMS-16 (ghi danh tự do, thời hạn truy cập), WEB-21 (đo Core Web Vitals).
4. Review bảo mật độc lập trước Production; TLS, mã hóa volume, sao lưu ngoài máy.
