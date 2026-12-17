# Checklist UAT (chạy trên http://localhost:3000)

Người thử đánh dấu `Đạt` hoặc `Lỗi` và ghi chú. Chỉ người thử / PO được ký nghiệm thu. Không dùng dữ liệu trẻ em thật (Q07/D05 chưa chốt).

Tài khoản: file `.env.demo-accounts.<id>.json` ở thư mục gốc (đổi mật khẩu ở lần đăng nhập đầu).

| #   | Vai trò                 | Thao tác                                                          | Kết quả mong đợi                                      | Đạt/Lỗi | Ghi chú |
| --- | ----------------------- | ----------------------------------------------------------------- | ----------------------------------------------------- | ------- | ------- |
| 1   | Khách                   | Xem trang chủ, khóa học, lịch khai giảng; gửi form tư vấn hai lần | Một lead, giữ nguồn (E2E-01)                          |         |         |
| 2   | Biên tập, Marketing     | Tạo trang nháp, đăng trang ở `/staff/cms`                         | Nháp không hiện công khai; đăng rồi thì hiện          |         |         |
| 3   | Tư vấn tuyển sinh       | Mở lead, chuyển bước, ghi cuộc gọi, đặt học thử                   | Lịch sử đủ, không mất nguồn                           |         |         |
| 4   | Quản trị                | Tạo cơ sở, tạo tài khoản, khóa tài khoản                          | Tài khoản bị khóa không đăng nhập được (E2E-07)       |         |         |
| 5   | Học vụ                  | Tạo học viên, liên kết phụ huynh, xếp lớp, tạo lịch               | Không trùng lịch                                      |         |         |
| 6   | Học vụ                  | Nhập file CSV/XLSX có dòng lỗi, chạy thử, nhập lại                | Báo dòng lỗi, không ghi trùng (E2E-09)                |         |         |
| 7   | Giáo viên               | Mở lớp, điểm danh, dạy bài; thử mở lớp không được phân công       | Lớp ngoài phạm vi bị từ chối (E2E-02)                 |         |         |
| 8   | Quản trị chương trình   | Công bố bài, sửa phiên bản mới                                    | Buổi cũ vẫn dùng phiên bản cũ (E2E-06)                |         |         |
| 9   | Giáo viên, Học viên     | Giao bài trắc nghiệm, làm bài, chấm, công bố                      | Điểm chỉ hiện sau khi công bố                         |         |         |
| 10  | Phụ huynh               | Xem con mình; đổi ID trên URL sang con khác                       | Bị từ chối, không lộ dữ liệu (E2E-05)                 |         |         |
| 11  | Kế toán                 | Lập bảng giá, hợp đồng, thu tiền; bấm thu hai lần                 | Một phiếu thu, tổng đúng VND                          |         |         |
| 12  | Giám đốc, Quản lý cơ sở | Xem dashboard, báo cáo                                            | Số khớp dữ liệu vừa nhập; quản lý chỉ thấy cơ sở mình |         |         |
| 13  | Mọi vai trò             | Lặp mục chính trên điện thoại                                     | Không vỡ bố cục, bấm được                             |         |         |

E2E-03 (phiếu mượn kit), E2E-04 (webhook thanh toán), E2E-08 (kỳ công) thuộc phần P2 hoặc chưa làm đủ, không nằm trong đợt này.

## Ký nghiệm thu

| Vai trò | Người ký | Ngày | Kết luận |
| ------- | -------- | ---- | -------- |
|         |          |      |          |
