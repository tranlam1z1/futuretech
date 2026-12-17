# Blocker và câu hỏi cần xác nhận

> **2026-12-17: PO ủy quyền agent tự quyết (D-065).** B1, B2b, B3, B4, B5, B8–B11, B13–B19, Q04, Q05, Q07 đã có quyết định mặc định và mã tương ứng; xem D-065. Bảng dưới giữ để tra lịch sử. Còn mở: Q07 cần luật sư rà soát trước dữ liệu thật; mục C (tài khoản, dịch vụ ngoài) và B12 vẫn BLOCKED.

## Bổ sung đợt 9

| Mã  | Câu hỏi                                                                                       | Đang áp dụng                                    |
| --- | --------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| B17 | Tư vấn viên (ADMISSIONS) có được ghi danh vào lớp không? BP-01 ghi "chốt đăng ký … ghi danh". | Không (thiếu `classes:manage`); học vụ ghi danh |
| B18 | Lưu hồ sơ ứng tuyển bao lâu?                                                                  | Lưu tới khi có chính sách; chỉ `hr:manage` đọc  |
| B19 | Thời hạn xử lý khiếu nại chuẩn (SLA)?                                                         | Nhân viên tự đặt hạn từng phiếu                 |

## Bổ sung đợt tự động 2026-12-17

| Mã  | Câu hỏi                                                                      | Đang áp dụng                                                            |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| B8  | CUSTOMER_CARE có xử lý khiếu nại không?                                      | Chưa cấp quyền (chờ B4); quản lý cơ sở, tuyển sinh, học vụ, admin xử lý |
| B9  | Công thức điểm, huy hiệu; có bảng xếp hạng trẻ không?                        | 10 điểm/buổi, 20/bài, 100/chứng chỉ; không xếp hạng                     |
| B10 | Sự đồng ý của phụ huynh trước khi đăng ảnh trẻ                               | Chỉ có lời nhắc trên màn tải; chưa có bản ghi đồng ý (Q07)              |
| B11 | Lương, hoa hồng tính thế nào?                                                | Chỉ chấm công và duyệt                                                  |
| B12 | LMS-05 bán khóa online, LMS-17/22/23/24 lớp trực tuyến, chạy code, robot, AI | Chưa làm: cần cổng thanh toán, nhà cung cấp, môi trường chạy code riêng |

## Bổ sung đợt 8

| Mã  | Câu hỏi                                                           | Đang áp dụng                   |
| --- | ----------------------------------------------------------------- | ------------------------------ |
| B13 | Thêm ClamAV để quét tệp tải lên (CRM-15, LMS-25)? Là hạ tầng mới. | Chưa thêm                      |
| B14 | Thêm thư viện `web-push` cho thông báo đẩy (LMS-46, CRM-45)?      | Chưa thêm                      |
| B16 | Giáo viên có được tự soạn, sửa giáo án của khóa (LMS-42)?         | Theo quyền `curriculum:author` |
| B15 | Khung KPI và JD theo phòng ban (CRM-35)                           | Chỉ có chỉ tiêu theo cơ sở     |

Mục D bên dưới đã lỗi thời: P2, P3, Integration được người dùng duyệt ngày 2026-12-17.

Cập nhật 2026-12-17. Trả lời theo mã (ví dụ "B1: chọn a").

## A. Chính sách nghiệp vụ

| Mã      | Câu hỏi                                                                                                                                                          | Đang áp dụng                                                                                                       | Chặn                                    |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| B1      | Buổi đã qua giờ mà chưa bấm "Bắt đầu" thì xử lý thế nào? (a) học vụ được hoàn thành nếu đã điểm danh; (b) cho giáo viên bắt đầu muộn trong N giờ; (c) giữ nguyên | (c): chỉ bắt đầu trong giờ học. Buổi quá giờ không hoàn thành được, nên không tính vào chứng chỉ, báo cáo          | Số liệu của các buổi quên bấm           |
| B2      | Chính sách ghép hồ sơ học viên khi nhập học                                                                                                                      | Nhân viên chọn thủ công; gợi ý theo họ tên + ngày sinh hoặc SĐT phụ huynh, chỉ trong cơ sở của lead; không tự ghép | —                                       |
| B2b     | Cho phép bỏ unique index `leads.student_id` (migration) để lead tái đăng ký trỏ thẳng tới hồ sơ cũ?                                                              | Chưa. Liên kết của lead thứ hai lưu trong sự kiện nhập học                                                         | Báo cáo theo lead của học viên quay lại |
| B3      | Doanh thu tính cho tư vấn viên theo quy tắc nào?                                                                                                                 | Chưa tính (null)                                                                                                   | CRM-39                                  |
| B4      | Vai trò CUSTOMER_CARE được những quyền gì?                                                                                                                       | Không có quyền                                                                                                     | Bàn giao CSKH (BP-01)                   |
| B5      | Giới hạn loại/dung lượng tệp học viên nộp; có bắt buộc quét mã độc?                                                                                              | Chưa nhận tệp                                                                                                      | LMS-25, ảnh/video LMS-37                |
| B6      | Ngưỡng chứng chỉ có được chỉnh theo từng lần cấp?                                                                                                                | Được chỉnh (có audit)                                                                                              | —                                       |
| B7      | "Học viên cần hỗ trợ" định nghĩa thế nào?                                                                                                                        | Vắng từ 2 buổi trong 30 ngày (D-051)                                                                               | —                                       |
| Q04/Q05 | Học vụ, bảng giá, bảo lưu, chuyển lớp, hoàn phí, ưu đãi                                                                                                          | Ghi nhận thủ công                                                                                                  | CRM-25, 26, 30, 31                      |

## B. Dữ liệu trẻ em và pháp lý

| Mã      | Cần                                                        | Chặn                                           |
| ------- | ---------------------------------------------------------- | ---------------------------------------------- |
| Q07/D05 | Chính sách đồng ý, thu hồi, lưu giữ, mã hóa, ảnh/video trẻ | LMS-47, LMS-50, dùng dữ liệu thật, AI (LMS-24) |

## C. Tài khoản và dịch vụ ngoài

| Mã      | Cần cung cấp                                   | Chặn                                    |
| ------- | ---------------------------------------------- | --------------------------------------- |
| Q08     | Email provider, Zalo OA/ZNS, SMS, Meta, TikTok | CRM-17, LMS-35, CRM-04, INT-03/04/05/13 |
| Q02     | File export hoặc API PSE ONE                   | CRM-03, INT-01                          |
| Q09     | Cổng thanh toán                                | INT-02, WEB-16                          |
| —       | Google OAuth client; nhà cung cấp SMS OTP      | LMS-06                                  |
| —       | Tài khoản GA4/GTM/Pixel                        | INT-09                                  |
| Q01/Q12 | Thương hiệu, nội dung, ảnh, cảm nhận thật      | WEB-02, 07, 09                          |

## D. Phạm vi

| Câu hỏi                                   | Ghi chú                                                               |
| ----------------------------------------- | --------------------------------------------------------------------- |
| Duyệt phạm vi P2 (39 mã) và P3 (14 mã)?   | Chưa duyệt nên chưa viết mã                                           |
| Đảo D-043 để làm thư viện media (WEB-29)? | Prompt 2026-12-17 liệt kê WEB-29 phải làm; chưa bắt đầu trong đợt này |
