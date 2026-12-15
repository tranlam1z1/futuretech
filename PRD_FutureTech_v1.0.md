# PRD — Nền tảng quản lý và đào tạo FutureTech / 8-bit

**Phiên bản:** 1.0-draft | **Ngày:** 15/12/2026 | **Trạng thái:** Chờ xác nhận nghiệp vụ, chưa phê duyệt triển khai

**Chủ sở hữu / người phê duyệt:** TBD — đại diện trung tâm. Tên FutureTech là tên làm việc; bảng Excel dùng thương hiệu 8-bit, cần xác nhận tên chính thức.

## 1. Nguồn và quy ước
- S1: Futuretech.docx, mục 1–7 (khảo sát hiện trạng).
- S2: Chức năng LMS.xlsx, bốn sheet LMS, Website, CRM, Tích hợp. Giữ nguyên mã, mức ưu tiên và giai đoạn của nguồn.
- [SOURCE]: có trong tài liệu đầu vào, không đồng nghĩa đã ký duyệt. [PROPOSED]: đặc tả bổ sung để thảo luận. [TBD]: chưa xác định. Các tiêu chí nghiệm thu bổ sung trong tài liệu là đề xuất, không phải kết quả kiểm thử.
- Không nghiên cứu thị trường bên ngoài trong bản này; không giả định API nhà cung cấp đã sẵn sàng.

## 2. Tổng quan, mục tiêu và phạm vi
Trung tâm đào tạo công nghệ cho trẻ 5–18 tuổi, hai mảng Lập trình và Robotics. Hiện khoảng 20 nhân sự, 50 lớp, 300 học viên, 2 cơ sở; dự kiến 4 cơ sở. Hệ thống hiện tại rời rạc giữa CRM, học tập, bảng tính và kế toán MISA AMIS. Tên CRM PSE ONE/VSD cần xác minh.

Mục tiêu: một hồ sơ học viên xuyên suốt từ marketing đến tuyển sinh, học tập, chăm sóc và tái ký; giảm nhập liệu lặp, bảo vệ học liệu, kiểm soát học cụ theo tiết và minh bạch tiến độ với phụ huynh. Ưu tiên web responsive, thao tác ngắn, phù hợp giáo viên và trẻ nhỏ.

Ngoài phạm vi hiện tại: quản lý thiết bị văn phòng; thay thế toàn bộ nghiệp vụ kế toán MISA; tự xây công cụ lập trình, mô phỏng robot và bán khóa tự học trong P1. Các mục P3 là định hướng, không phải cam kết phát hành.

## 3. Chỉ số thành công [PROPOSED]
| Chỉ số | Công thức | Nguồn | Chu kỳ |
|---|---|---|---|
| Chuyển đổi tuyển sinh | Lead nhập học / lead hợp lệ cùng cohort | CRM | Tháng |
| Tái ký | Học viên tái ký / học viên đủ điều kiện tái ký | CRM | Tháng |
| Nhật ký đúng hạn | Buổi có nhật ký công bố đúng hạn / buổi đã dạy | LMS | Tuần |
| Đối soát học cụ | Phiếu trả khớp / phiếu mượn đến hạn | Kho | Tuần |
| Hoàn thành học tập | Ghi danh hoàn thành / ghi danh đến hạn | LMS | Tháng |
| Chất lượng dữ liệu | Hồ sơ trùng chưa xử lý / hồ sơ đang hoạt động | CRM | Tuần |
Mốc cơ sở, ngưỡng mục tiêu, định nghĩa cohort và thời hạn nhật ký: TBD; quản lý xác nhận trước UAT.

## 4. Kiến trúc sản phẩm và điều hướng [PROPOSED]
```mermaid
flowchart LR
 W[Website CMS] --> C[CRM tuyển sinh]
 C --> H[Học vụ và tài chính]
 H --> L[LMS và lớp học]
 L --> P[Cổng phụ huynh]
 L --> T[Cổng giáo viên]
 H --> K[Kho học cụ]
 H --> N[Nhân sự và chấm công]
 P --> C
 C --> R[Báo cáo điều hành]
 L --> R
```
Một tên miền, đăng nhập thống nhất; phân khu công khai, nhân viên, giáo viên, học viên, phụ huynh. Không bắt buộc microservices hay một công nghệ cụ thể. CRM/học vụ sở hữu hồ sơ, ghi danh, lịch và học phí; LMS sở hữu nội dung, bài nộp, kết quả; điểm danh dùng một bản ghi chung. Website chỉ công bố dữ liệu đã duyệt.

## 5. Vai trò và phạm vi quyền [PROPOSED]
| Vai trò | Quyền nghiệp vụ | Phạm vi / giới hạn |
|---|---|---|
| Giám đốc | Báo cáo, phê duyệt chính sách | Toàn trung tâm |
| Quản lý cơ sở | Phân lead, lịch, nhân sự, báo cáo | Cơ sở được giao |
| Marketing | Chiến dịch, nguồn lead, CMS được cấp quyền | Không xem điểm hoặc lương |
| Tư vấn | Lead, học thử, đăng ký | Lead được giao; không sửa phiếu thu |
| CSKH | Nhật ký tương tác, phản hồi, tái ký | Học viên được giao |
| Học vụ | Lớp, ghi danh, lịch, học bù, kho | Cơ sở được giao |
| Kế toán | Thu phí, công nợ, đối soát, lương | Cơ sở được cấp quyền |
| Giáo viên/trợ giảng | Lịch, điểm danh, bài giảng, đánh giá | Lớp/tiết được phân công; trợ giảng theo quyền riêng |
| Biên tập | Soạn nội dung CMS | Không mặc định được xuất bản |
| Phụ huynh | Xem kết quả, phản hồi, học phí | Con đã xác minh liên kết |
| Học viên | Học, nộp bài, xem kết quả | Hồ sơ của mình, nội dung được ghi danh |
| Admin/IT | Cấu hình, quyền, tích hợp, nhật ký | Quyền đặc biệt có audit; không mặc định đọc dữ liệu nhạy cảm |
Quyền kiểm tra phía máy chủ trên từng đối tượng và hành động; mặc định từ chối. Quyền xuất dữ liệu, hoàn phí, sửa điểm đã công bố và duyệt lương tách riêng. Khi nghỉ việc: khóa phiên, thu hồi quyền, chuyển lead/lớp/tác vụ, giữ lịch sử tác giả; không xóa hồ sơ lịch sử.

## 6. Quy trình nghiệp vụ trọng yếu [PROPOSED]

### BP-01 — Tuyển sinh
**Actors:** Marketing → quản lý → tư vấn → học vụ → CSKH.

**Luồng chính:** Lead từ kênh hoặc nhập tay; lưu nguồn và UTM, kiểm tra trùng; quản lý xác nhận rồi phân theo luật; tư vấn ghi tương tác, đặt học thử, ghi kết quả test đầu vào; chốt đăng ký, tạo hồ sơ và ghi danh; bàn giao CSKH.

**Ngoại lệ:** Lead trùng: đưa vào hàng chờ gộp, giữ nguồn và lịch sử. Không đến học thử: đặt lại hoặc ghi lý do mất. Chưa đủ điều kiện nhập học: giữ trạng thái chờ.

**Truy vết:** CRM-04, CRM-05, CRM-06, CRM-09, CRM-11, CRM-12, CRM-24, WEB-13.

### BP-02 — Lịch và buổi dạy
**Actors:** Học vụ → giáo viên → phụ huynh.

**Luồng chính:** Tạo lớp, chương trình, phòng, giáo viên, lịch lặp; sinh từng buổi; kiểm tra trùng; giáo viên mở bài đúng tiết, điểm danh, dạy, ghi nhật ký, công bố cho phụ huynh.

**Ngoại lệ:** Đổi ca/giáo viên: kiểm tra lại xung đột và quyền; hủy buổi không tính công; sửa điểm danh có lý do và lịch sử.

**Truy vết:** CRM-29, CRM-30, CRM-31, LMS-01, LMS-02, LMS-20, LMS-37.

### BP-03 — Mượn trả học cụ
**Actors:** Học vụ/kho → giáo viên.

**Luồng chính:** Mở phiếu theo buổi thực tế, ghi thiết bị hoặc số lượng kit, tình trạng và người nhận; trả cuối buổi, kiểm đếm, ghi chênh lệch và sự cố; đóng phiếu khi đối soát.

**Ngoại lệ:** Không cho mượn vượt tồn khả dụng; thiếu/hỏng đưa vào xử lý, không tự quy trách nhiệm; phiếu chưa trả hiển thị cảnh báo.

**Truy vết:** CRM-32.

### BP-04 — Học phí và tái ký
**Actors:** Tư vấn → kế toán → CSKH.

**Luồng chính:** Chọn gói và ưu đãi, xác nhận hợp đồng, lập khoản phải thu, ghi phiếu thu và công nợ; theo dõi kết thúc khóa, tư vấn khóa tiếp theo, tạo ghi danh mới khi đủ điều kiện.

**Ngoại lệ:** Hoàn phí/bảo lưu cần phê duyệt theo chính sách TBD; giao dịch trùng không ghi thu hai lần; không tự khóa học vì nợ nếu chưa có quy định.

**Truy vết:** CRM-24, CRM-25, CRM-26, LMS-39, LMS-40.

### BP-05 — Học liệu và đánh giá
**Actors:** Quản lý đào tạo → giáo viên → học viên → phụ huynh.

**Luồng chính:** Tạo chương trình, khóa, chương, bài; duyệt phiên bản; gắn bài vào buổi; giao bài, nhận bài nộp, chấm và công bố; cấp chứng chỉ khi đạt điều kiện.

**Ngoại lệ:** Bài chưa duyệt không phát hành; nộp lỗi không mất bản đã lưu; sửa điểm công bố có lịch sử; chứng chỉ thu hồi có trạng thái.

**Truy vết:** LMS-02, LMS-11, LMS-13, LMS-14, LMS-25, LMS-27, LMS-29, LMS-33.

### BP-06 — Chấm công và lương
**Actors:** Giáo viên/văn phòng → quản lý → kế toán.

**Luồng chính:** Ghi tiết thực dạy và giờ văn phòng; xử lý đổi ca; quản lý xác nhận; tính lương giáo viên theo bậc 1–4 và thưởng theo chính sách; khóa kỳ sau duyệt.

**Ngoại lệ:** Không tính hai lần một tiết; điều chỉnh kỳ khóa bằng chứng từ điều chỉnh; mức lương, KPI và hoa hồng TBD.

**Truy vết:** CRM-33, CRM-34, CRM-35.

## 7. Quy tắc và vòng đời [PROPOSED]
| ID | Quy tắc / chuyển trạng thái |
|---|---|
| BR-01 | Lead: mới → liên hệ → hẹn thử → đã thử → chốt → nhập học; có thể mất với lý do; mở lại có lịch sử. |
| BR-02 | Ghi danh: chờ → hoạt động → bảo lưu / chuyển lớp → hoàn thành hoặc nghỉ; giữ lịch sử, không tạo hồ sơ học viên mới khi chuyển. |
| BR-03 | Buổi học: dự kiến → xác nhận → đang dạy → hoàn thành hoặc hủy; đổi lịch giữ mã buổi và lịch sử. |
| BR-04 | Học liệu: nháp → chờ duyệt → công bố → lưu trữ; buổi đã dạy giữ phiên bản được sử dụng. |
| BR-05 | Bài nộp: nháp → đã nộp → đã chấm → công bố; nộp lại theo cấu hình. |
| BR-06 | Phiếu kho: mở → đã giao → trả một phần / đã trả → đối soát → đóng; sự cố có hồ sơ riêng. |
| BR-07 | Khoản thu: chờ → thu một phần → đủ; hoàn/điều chỉnh ghi giao dịch riêng, không xóa lịch sử. |
| BR-08 | Mỗi học viên có mã nội bộ duy nhất; phụ huynh có thể liên kết nhiều con; xác minh trước cấp quyền. |
| BR-09 | Giáo viên chỉ truy cập học liệu đúng phân công và khoảng thời gian được phép; không cam kết chống chụp màn hình tuyệt đối. |
| BR-10 | Chấm công: nháp → gửi duyệt → duyệt → khóa kỳ; công thực tế không suy ra chỉ từ lịch dự kiến. |
| BR-11 | Dữ liệu trẻ em, ảnh/video và công bố dự án cần cơ chế đồng ý, thu hồi và giới hạn truy cập phù hợp. |
| BR-12 | Mọi thay đổi quyền, tài chính, điểm, kho và dữ liệu cá nhân quan trọng có audit. |

## 8. Danh mục yêu cầu chức năng và tiêu chí nghiệm thu
Các mục sau giữ nguyên nội dung nguồn S2; ID màn hình/kiểm thử được gán để truy vết. Tiêu chí bổ sung là [PROPOSED], cần cụ thể hóa trong UAT. Không tự đổi ưu tiên P1/P2/P3.

### 8.1 LMS

#### LMS-01 — Chế độ giảng bài trên lớp (trình chiếu)
- Nhóm: Giảng dạy tại lớp | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Giáo viên mở bài giảng toàn màn hình trên máy chiếu/TV: chuyển slide, video, phần nội dung; đánh dấu tiến độ buổi dạy; ghi chú sau buổi.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần chế độ giảng bài trên lớp (trình chiếu) để đáp ứng nghiệp vụ giảng dạy tại lớp.
- Nghiệm thu [PROPOSED] (TC-LMS-01): Với giáo viên được phân công, mở buổi đúng lịch và đúng phiên bản học liệu; tài khoản ngoài phân công bị từ chối. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-01 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A4:G4.

#### LMS-02 — Bài giảng gắn với lớp và lịch dạy
- Nhóm: Giảng dạy tại lớp | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mỗi buổi của lớp gắn với một bài giảng; giáo viên mở là thấy ngay bài của buổi hôm nay, không phải tìm.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần bài giảng gắn với lớp và lịch dạy để đáp ứng nghiệp vụ giảng dạy tại lớp.
- Nghiệm thu [PROPOSED] (TC-LMS-02): Với giáo viên được phân công, mở buổi đúng lịch và đúng phiên bản học liệu; tài khoản ngoài phân công bị từ chối. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-02 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A5:G5.

#### LMS-03 — Học liệu dùng chung nhiều cơ sở
- Nhóm: Giảng dạy tại lớp | Actor: Giáo viên, Quản lý | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Một kho bài giảng dùng chung cho các cơ sở, cập nhật một nơi, phân quyền chỉnh sửa theo vai trò.
- User story [PROPOSED]: Với vai trò Giáo viên, Quản lý, tôi cần học liệu dùng chung nhiều cơ sở để đáp ứng nghiệp vụ giảng dạy tại lớp.
- Nghiệm thu [PROPOSED] (TC-LMS-03): Với giáo viên được phân công, mở buổi đúng lịch và đúng phiên bản học liệu; tài khoản ngoài phân công bị từ chối. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-03 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A6:G6.

#### LMS-04 — Dự phòng khi mạng yếu
- Nhóm: Giảng dạy tại lớp | Actor: Giáo viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Tải trước bài giảng/video để dạy khi mạng chậm hoặc mất mạng.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần dự phòng khi mạng yếu để đáp ứng nghiệp vụ giảng dạy tại lớp.
- Nghiệm thu [PROPOSED] (TC-LMS-04): Với giáo viên được phân công, mở buổi đúng lịch và đúng phiên bản học liệu; tài khoản ngoài phân công bị từ chối. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-04 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A7:G7.

#### LMS-05 — Bán khoá học online tự học
- Nhóm: Quản lý khoá học | Actor: Phụ huynh | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Bán và học khoá online không cần đến lớp (chưa nằm trong kế hoạch trước mắt).
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần bán khoá học online tự học để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-05): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-05 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A8:G8.

#### LMS-06 — Đăng ký/đăng nhập
- Nhóm: Tài khoản & hồ sơ | Actor: Tất cả | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Email, SĐT, Google; đăng nhập một lần (SSO) với website.
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần đăng ký/đăng nhập để đáp ứng nghiệp vụ tài khoản & hồ sơ.
- Nghiệm thu [PROPOSED] (TC-LMS-06): Tài khoản hợp lệ truy cập đúng hồ sơ và quyền; liên kết sai hoặc tài khoản bị khóa không được truy cập. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-06 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A9:G9.

#### LMS-07 — Tài khoản phụ huynh liên kết con
- Nhóm: Tài khoản & hồ sơ | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Một phụ huynh quản lý nhiều học viên; chuyển đổi hồ sơ nhanh.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần tài khoản phụ huynh liên kết con để đáp ứng nghiệp vụ tài khoản & hồ sơ.
- Nghiệm thu [PROPOSED] (TC-LMS-07): Tài khoản hợp lệ truy cập đúng hồ sơ và quyền; liên kết sai hoặc tài khoản bị khóa không được truy cập. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-07 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A10:G10.

#### LMS-08 — Tài khoản học viên không cần email
- Nhóm: Tài khoản & hồ sơ | Actor: Học viên 5–12 | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Học viên nhỏ tuổi đăng nhập bằng mã lớp/mã học viên/QR do giáo viên cấp.
- User story [PROPOSED]: Với vai trò Học viên 5–12, tôi cần tài khoản học viên không cần email để đáp ứng nghiệp vụ tài khoản & hồ sơ.
- Nghiệm thu [PROPOSED] (TC-LMS-08): Tài khoản hợp lệ truy cập đúng hồ sơ và quyền; liên kết sai hoặc tài khoản bị khóa không được truy cập. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-08 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A11:G11.

#### LMS-09 — Phân quyền
- Nhóm: Tài khoản & hồ sơ | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Học viên, Phụ huynh, Giáo viên, Trợ giảng, Học vụ, Quản trị.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần phân quyền để đáp ứng nghiệp vụ tài khoản & hồ sơ.
- Nghiệm thu [PROPOSED] (TC-LMS-09): Tài khoản hợp lệ truy cập đúng hồ sơ và quyền; liên kết sai hoặc tài khoản bị khóa không được truy cập. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-09 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A12:G12.

#### LMS-10 — Hồ sơ năng lực học viên
- Nhóm: Tài khoản & hồ sơ | Actor: Học viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Huy hiệu, chứng chỉ, danh mục dự án, lộ trình đã hoàn thành.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần hồ sơ năng lực học viên để đáp ứng nghiệp vụ tài khoản & hồ sơ.
- Nghiệm thu [PROPOSED] (TC-LMS-10): Tài khoản hợp lệ truy cập đúng hồ sơ và quyền; liên kết sai hoặc tài khoản bị khóa không được truy cập. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-10 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A13:G13.

#### LMS-11 — Cây chương trình: Chương trình → Khoá → Chương → Bài
- Nhóm: Quản lý khoá học | Actor: Giáo viên, Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Cấu trúc linh hoạt theo từng mảng (Robotics, Scratch, Python, AI, Đồ hoạ...).
- User story [PROPOSED]: Với vai trò Giáo viên, Quản trị, tôi cần cây chương trình: chương trình → khoá → chương → bài để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-11): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-11 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A14:G14.

#### LMS-12 — Lộ trình học theo cấp độ & độ tuổi
- Nhóm: Quản lý khoá học | Actor: Học viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Điều kiện mở khoá cấp tiếp theo; gợi ý lộ trình.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần lộ trình học theo cấp độ & độ tuổi để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-12): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-12 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A15:G15.

#### LMS-13 — Bài học đa định dạng
- Nhóm: Quản lý khoá học | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Video, slide, PDF, ảnh, SCORM/H5P, bài đọc, link ngoài, nhúng YouTube.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần bài học đa định dạng để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-13): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-13 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A16:G16.

#### LMS-14 — Thư viện học liệu dùng chung
- Nhóm: Quản lý khoá học | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Kho bài giảng, giáo trình (Scratch, robotics), phiên bản, thẻ phân loại.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần thư viện học liệu dùng chung để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-14): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-14 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A17:G17.

#### LMS-15 — Hướng dẫn lắp ráp LEGO/robot từng bước
- Nhóm: Quản lý khoá học | Actor: Học viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Bản hướng dẫn tương tác có hình 3D/ảnh từng bước, danh sách chi tiết.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần hướng dẫn lắp ráp lego/robot từng bước để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-15): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-15 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A18:G18.

#### LMS-16 — Chế độ ghi danh
- Nhóm: Quản lý khoá học | Actor: Học vụ | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Ghi danh theo lớp, theo mã, tự do, trả phí; thời hạn truy cập.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần chế độ ghi danh để đáp ứng nghiệp vụ quản lý khoá học.
- Nghiệm thu [PROPOSED] (TC-LMS-16): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-16 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A19:G19.

#### LMS-17 — Lớp học trực tuyến tích hợp
- Nhóm: Lớp học trực tuyến | Actor: Giáo viên, Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: LMS trước mắt phục vụ lớp học tại trung tâm; dạy online là tuỳ chọn về sau (Zoom/Google Meet).
- User story [PROPOSED]: Với vai trò Giáo viên, Học viên, tôi cần lớp học trực tuyến tích hợp để đáp ứng nghiệp vụ lớp học trực tuyến.
- Nghiệm thu [PROPOSED] (TC-LMS-17): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-17 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A20:G20.

#### LMS-18 — Lịch học & nhắc lịch
- Nhóm: Lớp học trực tuyến | Actor: Học viên, Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Lịch cá nhân, đồng bộ Google Calendar, nhắc qua Zalo/email.
- User story [PROPOSED]: Với vai trò Học viên, Phụ huynh, tôi cần lịch học & nhắc lịch để đáp ứng nghiệp vụ lớp học trực tuyến.
- Nghiệm thu [PROPOSED] (TC-LMS-18): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-18 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A21:G21.

#### LMS-20 — Điểm danh buổi học
- Nhóm: Lớp học trực tuyến | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Điểm danh đồng bộ sang CRM.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần điểm danh buổi học để đáp ứng nghiệp vụ lớp học trực tuyến.
- Nghiệm thu [PROPOSED] (TC-LMS-20): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-20 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A22:G22.

#### LMS-21 — Nhúng / liên kết phần mềm học coding & robotics bên ngoài
- Nhóm: Thực hành lập trình & AI | Actor: Học viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mở nhanh các phần mềm bên ngoài (Scratch, Python, robot...) từ trong bài học; đăng nhập một lần (SSO) nếu phần mềm hỗ trợ; ghi nhận học viên đã truy cập.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần nhúng / liên kết phần mềm học coding & robotics bên ngoài để đáp ứng nghiệp vụ thực hành lập trình & ai.
- Nghiệm thu [PROPOSED] (TC-LMS-21): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-21 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A23:G23.

#### LMS-22 — Trình soạn thảo code (Python/JS) chạy trên trình duyệt
- Nhóm: Thực hành lập trình & AI | Actor: Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Chưa cần ở giai đoạn đầu vì phần mềm học coding đang dùng bên ngoài; chỉ xem xét nếu về sau muốn đưa vào LMS.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần trình soạn thảo code (python/js) chạy trên trình duyệt để đáp ứng nghiệp vụ thực hành lập trình & ai.
- Nghiệm thu [PROPOSED] (TC-LMS-22): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-22 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A24:G24.

#### LMS-23 — Mô phỏng robot / lập trình khối cho robot
- Nhóm: Thực hành lập trình & AI | Actor: Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Mô phỏng ảo trước khi lắp thật (nếu có giải pháp phù hợp).
- User story [PROPOSED]: Với vai trò Học viên, tôi cần mô phỏng robot / lập trình khối cho robot để đáp ứng nghiệp vụ thực hành lập trình & ai.
- Nghiệm thu [PROPOSED] (TC-LMS-23): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-23 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A25:G25.

#### LMS-24 — Trợ lý AI cho học viên
- Nhóm: Thực hành lập trình & AI | Actor: Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Gợi ý, giải thích lỗi, hỏi đáp theo giáo trình; kiểm soát an toàn nội dung cho trẻ em.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần trợ lý ai cho học viên để đáp ứng nghiệp vụ thực hành lập trình & ai.
- Nghiệm thu [PROPOSED] (TC-LMS-24): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-24 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A26:G26.

#### LMS-25 — Nộp & chấm dự án
- Nhóm: Thực hành lập trình & AI | Actor: Học viên, Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Nộp file/link/video; giáo viên chấm theo rubric, nhận xét.
- User story [PROPOSED]: Với vai trò Học viên, Giáo viên, tôi cần nộp & chấm dự án để đáp ứng nghiệp vụ thực hành lập trình & ai.
- Nghiệm thu [PROPOSED] (TC-LMS-25): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-25 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A27:G27.

#### LMS-26 — Ngân hàng câu hỏi
- Nhóm: Kiểm tra & đánh giá | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Trắc nghiệm, đúng/sai, điền khuyết, kéo thả, tự luận, mã code.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần ngân hàng câu hỏi để đáp ứng nghiệp vụ kiểm tra & đánh giá.
- Nghiệm thu [PROPOSED] (TC-LMS-26): Kết quả gắn đúng học viên, bài và lần làm; quyền công bố được kiểm tra; lỗi không làm mất bài nộp. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-26 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A28:G28.

#### LMS-27 — Bài tập & bài kiểm tra
- Nhóm: Kiểm tra & đánh giá | Actor: Học viên, Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Giới hạn thời gian, số lần làm, xáo trộn câu hỏi, chấm tự động.
- User story [PROPOSED]: Với vai trò Học viên, Giáo viên, tôi cần bài tập & bài kiểm tra để đáp ứng nghiệp vụ kiểm tra & đánh giá.
- Nghiệm thu [PROPOSED] (TC-LMS-27): Kết quả gắn đúng học viên, bài và lần làm; quyền công bố được kiểm tra; lỗi không làm mất bài nộp. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-27 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A29:G29.

#### LMS-28 — Rubric chấm dự án
- Nhóm: Kiểm tra & đánh giá | Actor: Giáo viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Tiêu chí chấm tuỳ chỉnh theo khoá.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần rubric chấm dự án để đáp ứng nghiệp vụ kiểm tra & đánh giá.
- Nghiệm thu [PROPOSED] (TC-LMS-28): Kết quả gắn đúng học viên, bài và lần làm; quyền công bố được kiểm tra; lỗi không làm mất bài nộp. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-28 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A30:G30.

#### LMS-29 — Sổ điểm & nhận xét
- Nhóm: Kiểm tra & đánh giá | Actor: Giáo viên, Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Điểm theo buổi/chương/khoá, nhận xét định kỳ gửi phụ huynh.
- User story [PROPOSED]: Với vai trò Giáo viên, Phụ huynh, tôi cần sổ điểm & nhận xét để đáp ứng nghiệp vụ kiểm tra & đánh giá.
- Nghiệm thu [PROPOSED] (TC-LMS-29): Kết quả gắn đúng học viên, bài và lần làm; quyền công bố được kiểm tra; lỗi không làm mất bài nộp. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-29 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A31:G31.

#### LMS-30 — Cuộc thi trực tuyến
- Nhóm: Kiểm tra & đánh giá | Actor: Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Tổ chức vòng thi, bảng xếp hạng, kết quả.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần cuộc thi trực tuyến để đáp ứng nghiệp vụ kiểm tra & đánh giá.
- Nghiệm thu [PROPOSED] (TC-LMS-30): Kết quả gắn đúng học viên, bài và lần làm; quyền công bố được kiểm tra; lỗi không làm mất bài nộp. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-30 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A32:G32.

#### LMS-31 — Điểm, huy hiệu, cấp độ, bảng xếp hạng
- Nhóm: Gamification | Actor: Học viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Khích lệ học viên theo thang điểm phù hợp lứa tuổi.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần điểm, huy hiệu, cấp độ, bảng xếp hạng để đáp ứng nghiệp vụ gamification.
- Nghiệm thu [PROPOSED] (TC-LMS-31): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-31 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A33:G33.

#### LMS-32 — Nhiệm vụ & chuỗi ngày học
- Nhóm: Gamification | Actor: Học viên | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Streak, thử thách tuần.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần nhiệm vụ & chuỗi ngày học để đáp ứng nghiệp vụ gamification.
- Nghiệm thu [PROPOSED] (TC-LMS-32): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-32 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A34:G34.

#### LMS-33 — Chứng chỉ điện tử
- Nhóm: Chứng nhận | Actor: Học viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mẫu chứng chỉ tuỳ biến, mã QR xác thực, tự cấp khi hoàn thành.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần chứng chỉ điện tử để đáp ứng nghiệp vụ chứng nhận.
- Nghiệm thu [PROPOSED] (TC-LMS-33): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-33 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A35:G35.

#### LMS-34 — Tra cứu & xác thực chứng chỉ công khai
- Nhóm: Chứng nhận | Actor: Công chúng | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Trang tra cứu trên website.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần tra cứu & xác thực chứng chỉ công khai để đáp ứng nghiệp vụ chứng nhận.
- Nghiệm thu [PROPOSED] (TC-LMS-34): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-34 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A36:G36.

#### LMS-35 — Thông báo & tin nhắn
- Nhóm: Tương tác | Actor: Tất cả | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Thông báo trong ứng dụng, email, Zalo; nhắn giữa giáo viên – phụ huynh.
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần thông báo & tin nhắn để đáp ứng nghiệp vụ tương tác.
- Nghiệm thu [PROPOSED] (TC-LMS-35): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-35 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A37:G37.

#### LMS-36 — Diễn đàn / hỏi đáp theo lớp
- Nhóm: Tương tác | Actor: Học viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Có kiểm duyệt nội dung.
- User story [PROPOSED]: Với vai trò Học viên, tôi cần diễn đàn / hỏi đáp theo lớp để đáp ứng nghiệp vụ tương tác.
- Nghiệm thu [PROPOSED] (TC-LMS-36): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-36 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A38:G38.

#### LMS-37 — Nhật ký học tập gửi phụ huynh
- Nhóm: Tương tác | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Báo cáo sau buổi: nội dung, ảnh/video sản phẩm, nhận xét.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần nhật ký học tập gửi phụ huynh để đáp ứng nghiệp vụ tương tác.
- Nghiệm thu [PROPOSED] (TC-LMS-37): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-37 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A39:G39.

#### LMS-38 — Theo dõi tiến độ & kết quả của con
- Nhóm: Cổng phụ huynh | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Điểm danh, điểm, nhận xét, dự án, lịch học.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần theo dõi tiến độ & kết quả của con để đáp ứng nghiệp vụ cổng phụ huynh.
- Nghiệm thu [PROPOSED] (TC-LMS-38): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-38 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A40:G40.

#### LMS-39 — Xem & thanh toán học phí
- Nhóm: Cổng phụ huynh | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Đồng bộ với CRM, lịch sử giao dịch, biên nhận.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần xem & thanh toán học phí để đáp ứng nghiệp vụ cổng phụ huynh.
- Nghiệm thu [PROPOSED] (TC-LMS-39): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-39 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A41:G41.

#### LMS-40 — Đăng ký khoá tiếp theo / tái đăng ký
- Nhóm: Cổng phụ huynh | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Gợi ý khoá phù hợp, đăng ký một chạm.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần đăng ký khoá tiếp theo / tái đăng ký để đáp ứng nghiệp vụ cổng phụ huynh.
- Nghiệm thu [PROPOSED] (TC-LMS-40): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-40 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A42:G42.

#### LMS-41 — Bảng điều khiển giáo viên
- Nhóm: Cổng giáo viên | Actor: Giáo viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Lớp phụ trách, lịch dạy, bài cần chấm, học viên cần hỗ trợ.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần bảng điều khiển giáo viên để đáp ứng nghiệp vụ cổng giáo viên.
- Nghiệm thu [PROPOSED] (TC-LMS-41): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-41 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A43:G43.

#### LMS-42 — Soạn & sao chép giáo án
- Nhóm: Cổng giáo viên | Actor: Giáo viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Sao chép khoá giữa các lớp, chia sẻ giáo án giữa giáo viên.
- User story [PROPOSED]: Với vai trò Giáo viên, tôi cần soạn & sao chép giáo án để đáp ứng nghiệp vụ cổng giáo viên.
- Nghiệm thu [PROPOSED] (TC-LMS-42): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-42 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A44:G44.

#### LMS-43 — Báo cáo tiến độ học tập
- Nhóm: Báo cáo & phân tích | Actor: Giáo viên, Quản lý | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Theo học viên, lớp, khoá; tỷ lệ hoàn thành, thời gian học.
- User story [PROPOSED]: Với vai trò Giáo viên, Quản lý, tôi cần báo cáo tiến độ học tập để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-LMS-43): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-43 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A45:G45.

#### LMS-44 — Phát hiện học viên có nguy cơ bỏ học
- Nhóm: Báo cáo & phân tích | Actor: Học vụ | Ưu tiên: Nên có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Cảnh báo vắng mặt, điểm thấp, không hoạt động.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần phát hiện học viên có nguy cơ bỏ học để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-LMS-44): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-44 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A46:G46.

#### LMS-45 — Báo cáo chất lượng giáo viên
- Nhóm: Báo cáo & phân tích | Actor: Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Điểm hài lòng, tỷ lệ hoàn thành lớp.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần báo cáo chất lượng giáo viên để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-LMS-45): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-45 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A47:G47.

#### LMS-46 — Ứng dụng di động / PWA cho học viên & phụ huynh
- Nhóm: Nền tảng | Actor: Học viên, Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Học, nhận thông báo, xem tiến độ trên điện thoại.
- User story [PROPOSED]: Với vai trò Học viên, Phụ huynh, tôi cần ứng dụng di động / pwa cho học viên & phụ huynh để đáp ứng nghiệp vụ nền tảng.
- Nghiệm thu [PROPOSED] (TC-LMS-46): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-46 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A48:G48.

#### LMS-47 — An toàn trẻ em
- Nhóm: Nền tảng | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Kiểm duyệt nội dung, giới hạn chia sẻ thông tin cá nhân, đồng ý của phụ huynh.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần an toàn trẻ em để đáp ứng nghiệp vụ nền tảng.
- Nghiệm thu [PROPOSED] (TC-LMS-47): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-47 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A49:G49.

#### LMS-48 — Tích hợp CRM & Website
- Nhóm: Nền tảng | Actor: IT | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Đồng bộ học viên, lớp, điểm danh, học phí, trạng thái ghi danh hai chiều.
- User story [PROPOSED]: Với vai trò IT, tôi cần tích hợp crm & website để đáp ứng nghiệp vụ nền tảng.
- Nghiệm thu [PROPOSED] (TC-LMS-48): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-48 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A50:G50.

#### LMS-49 — API / Webhook mở
- Nhóm: Nền tảng | Actor: IT | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Để mở rộng với phần mềm khác của 8-bit.
- User story [PROPOSED]: Với vai trò IT, tôi cần api / webhook mở để đáp ứng nghiệp vụ nền tảng.
- Nghiệm thu [PROPOSED] (TC-LMS-49): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-49 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A51:G51.

#### LMS-50 — Sao lưu, bảo mật, tuân thủ NĐ 13/2023
- Nhóm: Nền tảng | Actor: IT | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mã hoá, phân quyền dữ liệu trẻ em.
- User story [PROPOSED]: Với vai trò IT, tôi cần sao lưu, bảo mật, tuân thủ nđ 13/2023 để đáp ứng nghiệp vụ nền tảng.
- Nghiệm thu [PROPOSED] (TC-LMS-50): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-LMS-50 (điểm chức năng, không nhất thiết là màn riêng); S2/LMS!A52:G52.

### 8.2 Website

#### WEB-01 — Trang chủ
- Nhóm: Trang công khai | Actor: Phụ huynh, học viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Banner, giới thiệu trung tâm, khoá học nổi bật, tin tức, đăng ký tư vấn nhanh.
- User story [PROPOSED]: Với vai trò Phụ huynh, học viên, tôi cần trang chủ để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-01): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-01 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A4:G4.

#### WEB-02 — Giới thiệu 8-bit
- Nhóm: Trang công khai | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Câu chuyện, tầm nhìn, sứ mệnh, đội ngũ giáo viên, cơ sở vật chất, đối tác (Hồng Đức...).
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần giới thiệu 8-bit để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-02): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-02 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A5:G5.

#### WEB-03 — Danh mục chương trình đào tạo
- Nhóm: Trang công khai | Actor: Phụ huynh, học viên | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Trang riêng cho LEGO & Robotics, Lập trình, AI, Thiết kế đồ hoạ, Tin học; lọc theo độ tuổi 5–18, trình độ.
- User story [PROPOSED]: Với vai trò Phụ huynh, học viên, tôi cần danh mục chương trình đào tạo để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-03): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-03 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A6:G6.

#### WEB-04 — Trang chi tiết khoá học
- Nhóm: Trang công khai | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mục tiêu, lộ trình, giáo trình, lịch khai giảng, học phí, giáo viên, câu hỏi thường gặp, nút đăng ký.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần trang chi tiết khoá học để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-04): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-04 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A7:G7.

#### WEB-05 — Lịch khai giảng
- Nhóm: Trang công khai | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Hiển thị lịch lớp sắp khai giảng theo cơ sở, độ tuổi, chương trình.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần lịch khai giảng để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-05): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-05 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A8:G8.

#### WEB-06 — Tin tức / Blog
- Nhóm: Trang công khai | Actor: Công chúng | Ưu tiên: Nên có | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Quản lý bài viết, chuyên mục, thẻ; chuẩn SEO; chia sẻ mạng xã hội.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần tin tức / blog để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-06): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-06 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A9:G9.

#### WEB-07 — Thư viện ảnh / video hoạt động
- Nhóm: Trang công khai | Actor: Công chúng | Ưu tiên: Nên có | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Album sự kiện, lễ trao giải, video học viên; tích hợp YouTube/TikTok.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần thư viện ảnh / video hoạt động để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-07): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-07 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A10:G10.

#### WEB-08 — Sản phẩm học viên
- Nhóm: Trang công khai | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Trưng bày dự án robot, game, thiết kế của học viên (có kiểm duyệt).
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần sản phẩm học viên để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-08): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-08 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A11:G11.

#### WEB-09 — Cảm nhận phụ huynh / học viên
- Nhóm: Trang công khai | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Module testimonial có ảnh, video.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần cảm nhận phụ huynh / học viên để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-09): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-09 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A12:G12.

#### WEB-10 — Cuộc thi & sự kiện
- Nhóm: Trang công khai | Actor: Học viên, trường học | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Trang giới thiệu, đăng ký thi, công bố kết quả (VD: Robotics Innovation Competition).
- User story [PROPOSED]: Với vai trò Học viên, trường học, tôi cần cuộc thi & sự kiện để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-10): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-10 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A13:G13.

#### WEB-11 — Tuyển dụng
- Nhóm: Trang công khai | Actor: Ứng viên | Ưu tiên: Có thể có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Đăng tin tuyển giáo viên/nhân sự, form ứng tuyển, quản lý hồ sơ.
- User story [PROPOSED]: Với vai trò Ứng viên, tôi cần tuyển dụng để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-11): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-11 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A14:G14.

#### WEB-12 — Liên hệ & bản đồ
- Nhóm: Trang công khai | Actor: Công chúng | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Thông tin cơ sở, Google Maps, form liên hệ, nút Zalo/Messenger/hotline.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần liên hệ & bản đồ để đáp ứng nghiệp vụ trang công khai.
- Nghiệm thu [PROPOSED] (TC-WEB-12): Nội dung đã công bố hiển thị đúng trên thiết bị mục tiêu; nội dung nháp không truy cập công khai. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-12 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A15:G15.

#### WEB-13 — Form đăng ký tư vấn / học thử
- Nhóm: Chuyển đổi (Lead) | Actor: Phụ huynh | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Thu thập thông tin phụ huynh, tuổi con, chương trình quan tâm; gửi thẳng vào CRM.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần form đăng ký tư vấn / học thử để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-13): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-13 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A16:G16.

#### WEB-14 — Đặt lịch học thử trực tuyến
- Nhóm: Chuyển đổi (Lead) | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Chọn khung giờ, cơ sở, giáo viên; tự gửi xác nhận và nhắc lịch.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần đặt lịch học thử trực tuyến để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-14): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-14 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A17:G17.

#### WEB-15 — Đăng ký khoá học trực tuyến
- Nhóm: Chuyển đổi (Lead) | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Chọn lớp, nhập thông tin học viên, xác nhận đăng ký.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần đăng ký khoá học trực tuyến để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-15): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-15 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A18:G18.

#### WEB-16 — Thanh toán học phí online
- Nhóm: Chuyển đổi (Lead) | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: VNPay/MoMo/ZaloPay/chuyển khoản QR, xuất biên nhận tự động.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần thanh toán học phí online để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-16): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-16 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A19:G19.

#### WEB-17 — Landing page chiến dịch
- Nhóm: Chuyển đổi (Lead) | Actor: Marketing | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Tạo nhanh landing page theo chiến dịch/sự kiện, gắn UTM, A/B test.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần landing page chiến dịch để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-17): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-17 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A20:G20.

#### WEB-18 — Chat widget & chatbot
- Nhóm: Chuyển đổi (Lead) | Actor: Phụ huynh | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Nút Messenger/Zalo OA/hotline; chatbot AI là tuỳ chọn về sau (AI Agent Fanpage chưa có).
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần chat widget & chatbot để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-18): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-18 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A21:G21.

#### WEB-19 — Popup / thanh thông báo khuyến mại
- Nhóm: Chuyển đổi (Lead) | Actor: Marketing | Ưu tiên: Có thể có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Cấu hình popup theo thời gian, trang, hành vi.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần popup / thanh thông báo khuyến mại để đáp ứng nghiệp vụ chuyển đổi (lead).
- Nghiệm thu [PROPOSED] (TC-WEB-19): Gửi thông tin hợp lệ tạo đúng bản ghi và xác nhận; lỗi hoặc gửi lặp không tạo bản ghi ngoài ý muốn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-19 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A22:G22.

#### WEB-20 — Bán bộ kit LEGO/robot, sách, quà
- Nhóm: Cửa hàng (nếu có) | Actor: Phụ huynh | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Giỏ hàng, mã giảm giá, thanh toán, quản lý đơn, vận chuyển.
- User story [PROPOSED]: Với vai trò Phụ huynh, tôi cần bán bộ kit lego/robot, sách, quà để đáp ứng nghiệp vụ cửa hàng (nếu có).
- Nghiệm thu [PROPOSED] (TC-WEB-20): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-20 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A23:G23.

#### WEB-21 — Chuẩn SEO on-page
- Nhóm: SEO & Marketing | Actor: Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Meta, schema, sitemap, robots, URL thân thiện, breadcrumb, tối ưu tốc độ (Core Web Vitals).
- User story [PROPOSED]: Với vai trò Marketing, tôi cần chuẩn seo on-page để đáp ứng nghiệp vụ seo & marketing.
- Nghiệm thu [PROPOSED] (TC-WEB-21): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-21 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A24:G24.

#### WEB-22 — Tích hợp tracking
- Nhóm: SEO & Marketing | Actor: Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Google Analytics 4, Tag Manager, Meta Pixel, TikTok Pixel, Google Search Console.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần tích hợp tracking để đáp ứng nghiệp vụ seo & marketing.
- Nghiệm thu [PROPOSED] (TC-WEB-22): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-22 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A25:G25.

#### WEB-23 — Đăng ký nhận bản tin
- Nhóm: SEO & Marketing | Actor: Công chúng | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Thu email, tích hợp email marketing/Zalo ZNS.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần đăng ký nhận bản tin để đáp ứng nghiệp vụ seo & marketing.
- Nghiệm thu [PROPOSED] (TC-WEB-23): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-23 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A26:G26.

#### WEB-24 — Chia sẻ & liên kết mạng xã hội
- Nhóm: SEO & Marketing | Actor: Công chúng | Ưu tiên: Nên có | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Nút share, nhúng feed Fanpage/TikTok.
- User story [PROPOSED]: Với vai trò Công chúng, tôi cần chia sẻ & liên kết mạng xã hội để đáp ứng nghiệp vụ seo & marketing.
- Nghiệm thu [PROPOSED] (TC-WEB-24): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-24 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A27:G27.

#### WEB-25 — Responsive
- Nhóm: Đa ngôn ngữ & giao diện | Actor: Tất cả | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Hiển thị tốt trên mobile, tablet, desktop.
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần responsive để đáp ứng nghiệp vụ đa ngôn ngữ & giao diện.
- Nghiệm thu [PROPOSED] (TC-WEB-25): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-25 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A28:G28.

#### WEB-26 — Đa ngôn ngữ Việt/Anh
- Nhóm: Đa ngôn ngữ & giao diện | Actor: Tất cả | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Chuyển đổi ngôn ngữ, quản lý nội dung từng ngôn ngữ.
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần đa ngôn ngữ việt/anh để đáp ứng nghiệp vụ đa ngôn ngữ & giao diện.
- Nghiệm thu [PROPOSED] (TC-WEB-26): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-26 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A29:G29.

#### WEB-27 — Chế độ sáng/tối, truy cập
- Nhóm: Đa ngôn ngữ & giao diện | Actor: Tất cả | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Đạt chuẩn cơ bản về khả năng tiếp cận (độ tương phản, cỡ chữ).
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần chế độ sáng/tối, truy cập để đáp ứng nghiệp vụ đa ngôn ngữ & giao diện.
- Nghiệm thu [PROPOSED] (TC-WEB-27): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-27 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A30:G30.

#### WEB-28 — Quản lý trang, bài viết, banner
- Nhóm: Quản trị nội dung (CMS) | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Soạn thảo trực quan, lên lịch đăng, lưu nháp, lịch sử phiên bản.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần quản lý trang, bài viết, banner để đáp ứng nghiệp vụ quản trị nội dung (cms).
- Nghiệm thu [PROPOSED] (TC-WEB-28): Người có quyền lưu và công bố nội dung hợp lệ; người không có quyền bị từ chối; lưu lịch sử thay đổi. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-28 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A31:G31.

#### WEB-29 — Thư viện media
- Nhóm: Quản trị nội dung (CMS) | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Upload, nén ảnh tự động, phân thư mục.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần thư viện media để đáp ứng nghiệp vụ quản trị nội dung (cms).
- Nghiệm thu [PROPOSED] (TC-WEB-29): Người có quyền lưu và công bố nội dung hợp lệ; người không có quyền bị từ chối; lưu lịch sử thay đổi. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-29 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A32:G32.

#### WEB-30 — Phân quyền quản trị
- Nhóm: Quản trị nội dung (CMS) | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Vai trò: Admin, Biên tập, Marketing; nhật ký thao tác.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần phân quyền quản trị để đáp ứng nghiệp vụ quản trị nội dung (cms).
- Nghiệm thu [PROPOSED] (TC-WEB-30): Người có quyền lưu và công bố nội dung hợp lệ; người không có quyền bị từ chối; lưu lịch sử thay đổi. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-30 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A33:G33.

#### WEB-31 — Quản lý menu, footer, cấu hình chung
- Nhóm: Quản trị nội dung (CMS) | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Không cần lập trình.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần quản lý menu, footer, cấu hình chung để đáp ứng nghiệp vụ quản trị nội dung (cms).
- Nghiệm thu [PROPOSED] (TC-WEB-31): Người có quyền lưu và công bố nội dung hợp lệ; người không có quyền bị từ chối; lưu lịch sử thay đổi. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-31 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A34:G34.

#### WEB-32 — Quản lý form & dữ liệu gửi về
- Nhóm: Quản trị nội dung (CMS) | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Xem, xuất, gán lead; chống spam (reCAPTCHA).
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần quản lý form & dữ liệu gửi về để đáp ứng nghiệp vụ quản trị nội dung (cms).
- Nghiệm thu [PROPOSED] (TC-WEB-32): Người có quyền lưu và công bố nội dung hợp lệ; người không có quyền bị từ chối; lưu lịch sử thay đổi. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-32 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A35:G35.

#### WEB-33 — Bảo mật
- Nhóm: Kỹ thuật | Actor: IT | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: SSL, chống tấn công cơ bản, sao lưu tự động, tuân thủ bảo vệ dữ liệu cá nhân (NĐ 13/2023).
- User story [PROPOSED]: Với vai trò IT, tôi cần bảo mật để đáp ứng nghiệp vụ kỹ thuật.
- Nghiệm thu [PROPOSED] (TC-WEB-33): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-WEB-33 (điểm chức năng, không nhất thiết là màn riêng); S2/Website!A36:G36.

### 8.3 CRM

#### CRM-01 — Quản lý đa cơ sở
- Nhóm: Hệ thống | Actor: Quản lý | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Dữ liệu, lớp, nhân sự, báo cáo tách theo cơ sở và tổng hợp toàn hệ thống; thêm cơ sở mới không cần lập trình (hiện 2, dự kiến 4 cơ sở).
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần quản lý đa cơ sở để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-01): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-01 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A4:G4.

#### CRM-02 — Chuyển học viên giữa các cơ sở
- Nhóm: Hệ thống | Actor: Học vụ | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Chuyển hồ sơ, lịch sử học và công nợ khi học viên đổi cơ sở.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần chuyển học viên giữa các cơ sở để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-02): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-02 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A5:G5.

#### CRM-03 — Chuyển dữ liệu từ PSE ONE
- Nhóm: Hệ thống | Actor: IT, Học vụ | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Nhập dữ liệu học viên, phụ huynh, lớp, học phí hiện có từ phần mềm PSE ONE (cách nhập/đồng bộ do bên thứ 3 đề xuất).
- User story [PROPOSED]: Với vai trò IT, Học vụ, tôi cần chuyển dữ liệu từ pse one để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-03): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-03 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A6:G6.

#### CRM-04 — Thu thập lead đa kênh
- Nhóm: Quản lý Lead | Actor: Tư vấn, Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Tự động nhận lead từ website, Facebook Lead Ads, Fanpage/Messenger, Zalo, TikTok, hotline, nhập tay, import Excel.
- User story [PROPOSED]: Với vai trò Tư vấn, Marketing, tôi cần thu thập lead đa kênh để đáp ứng nghiệp vụ quản lý lead.
- Nghiệm thu [PROPOSED] (TC-CRM-04): Lead hợp lệ được ghi nhận với nguồn và người phụ trách; lead trùng hoặc lỗi được xử lý mà không mất lịch sử. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-04 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A7:G7.

#### CRM-05 — Phân phối lead tự động
- Nhóm: Quản lý Lead | Actor: Quản lý | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Chia theo luật: round-robin, theo cơ sở, chương trình, nguồn; cảnh báo lead chưa xử lý.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần phân phối lead tự động để đáp ứng nghiệp vụ quản lý lead.
- Nghiệm thu [PROPOSED] (TC-CRM-05): Lead hợp lệ được ghi nhận với nguồn và người phụ trách; lead trùng hoặc lỗi được xử lý mà không mất lịch sử. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-05 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A8:G8.

#### CRM-06 — Chống trùng lead
- Nhóm: Quản lý Lead | Actor: Tư vấn | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Phát hiện trùng theo SĐT/email, gộp hồ sơ.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần chống trùng lead để đáp ứng nghiệp vụ quản lý lead.
- Nghiệm thu [PROPOSED] (TC-CRM-06): Lead hợp lệ được ghi nhận với nguồn và người phụ trách; lead trùng hoặc lỗi được xử lý mà không mất lịch sử. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-06 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A9:G9.

#### CRM-07 — Chấm điểm & phân loại lead
- Nhóm: Quản lý Lead | Actor: Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Nóng/ấm/lạnh theo hành vi và thông tin.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần chấm điểm & phân loại lead để đáp ứng nghiệp vụ quản lý lead.
- Nghiệm thu [PROPOSED] (TC-CRM-07): Lead hợp lệ được ghi nhận với nguồn và người phụ trách; lead trùng hoặc lỗi được xử lý mà không mất lịch sử. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-07 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A10:G10.

#### CRM-08 — Theo dõi nguồn & UTM
- Nhóm: Quản lý Lead | Actor: Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Nguồn, chiến dịch, chi phí mỗi lead.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần theo dõi nguồn & utm để đáp ứng nghiệp vụ quản lý lead.
- Nghiệm thu [PROPOSED] (TC-CRM-08): Lead hợp lệ được ghi nhận với nguồn và người phụ trách; lead trùng hoặc lỗi được xử lý mà không mất lịch sử. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-08 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A11:G11.

#### CRM-09 — Pipeline tuyển sinh dạng kanban
- Nhóm: Phễu tuyển sinh | Actor: Tư vấn | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Các bước: Lead mới → Liên hệ → Hẹn học thử → Đã học thử → Chốt đăng ký → Nhập học / Mất; tuỳ chỉnh bước.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần pipeline tuyển sinh dạng kanban để đáp ứng nghiệp vụ phễu tuyển sinh.
- Nghiệm thu [PROPOSED] (TC-CRM-09): Thao tác cập nhật đúng trạng thái, lưu thời điểm và người thực hiện; chuyển trạng thái không hợp lệ bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-09 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A12:G12.

#### CRM-10 — Lý do thất bại
- Nhóm: Phễu tuyển sinh | Actor: Tư vấn | Ưu tiên: Nên có | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Bắt buộc chọn lý do khi đánh mất lead để phân tích.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần lý do thất bại để đáp ứng nghiệp vụ phễu tuyển sinh.
- Nghiệm thu [PROPOSED] (TC-CRM-10): Thao tác cập nhật đúng trạng thái, lưu thời điểm và người thực hiện; chuyển trạng thái không hợp lệ bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-10 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A13:G13.

#### CRM-11 — Quản lý lịch học thử
- Nhóm: Phễu tuyển sinh | Actor: Tư vấn | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Đặt lịch, nhắc lịch tự động, điểm danh học thử, ghi nhận kết quả.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần quản lý lịch học thử để đáp ứng nghiệp vụ phễu tuyển sinh.
- Nghiệm thu [PROPOSED] (TC-CRM-11): Thao tác cập nhật đúng trạng thái, lưu thời điểm và người thực hiện; chuyển trạng thái không hợp lệ bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-11 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A14:G14.

#### CRM-12 — Hồ sơ phụ huynh – học viên
- Nhóm: Hồ sơ khách hàng | Actor: Tư vấn | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Một phụ huynh có nhiều con; thông tin cá nhân, trường, lớp, sở thích, năng lực.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần hồ sơ phụ huynh – học viên để đáp ứng nghiệp vụ hồ sơ khách hàng.
- Nghiệm thu [PROPOSED] (TC-CRM-12): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-12 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A15:G15.

#### CRM-13 — Lịch sử tương tác 360°
- Nhóm: Hồ sơ khách hàng | Actor: Tư vấn, CSKH | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Gọi, nhắn, email, ghi chú, lịch học, thanh toán, khiếu nại trên một dòng thời gian.
- User story [PROPOSED]: Với vai trò Tư vấn, CSKH, tôi cần lịch sử tương tác 360° để đáp ứng nghiệp vụ hồ sơ khách hàng.
- Nghiệm thu [PROPOSED] (TC-CRM-13): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-13 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A16:G16.

#### CRM-14 — Gắn thẻ & phân nhóm
- Nhóm: Hồ sơ khách hàng | Actor: Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Phân khúc theo độ tuổi, chương trình, khu vực, giá trị.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần gắn thẻ & phân nhóm để đáp ứng nghiệp vụ hồ sơ khách hàng.
- Nghiệm thu [PROPOSED] (TC-CRM-14): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-14 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A17:G17.

#### CRM-15 — Quản lý tệp đính kèm
- Nhóm: Hồ sơ khách hàng | Actor: Tư vấn | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Hợp đồng, biên nhận, giấy tờ.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần quản lý tệp đính kèm để đáp ứng nghiệp vụ hồ sơ khách hàng.
- Nghiệm thu [PROPOSED] (TC-CRM-15): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-15 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A18:G18.

#### CRM-16 — Tích hợp tổng đài / click-to-call
- Nhóm: Chăm sóc & liên lạc | Actor: Tư vấn | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Gọi trực tiếp từ CRM, ghi âm, lưu lịch sử cuộc gọi.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần tích hợp tổng đài / click-to-call để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-16): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-16 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A19:G19.

#### CRM-17 — Gửi SMS / Zalo ZNS / Email hàng loạt
- Nhóm: Chăm sóc & liên lạc | Actor: Marketing, CSKH | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Mẫu tin, cá nhân hoá, lên lịch, báo cáo gửi/đọc.
- User story [PROPOSED]: Với vai trò Marketing, CSKH, tôi cần gửi sms / zalo zns / email hàng loạt để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-17): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-17 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A20:G20.

#### CRM-18 — Hộp thư hợp nhất
- Nhóm: Chăm sóc & liên lạc | Actor: Tư vấn | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Gom tin nhắn Messenger, Zalo OA, Email về một nơi; gán người phụ trách.
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần hộp thư hợp nhất để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-18): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-18 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A21:G21.

#### CRM-19 — Tích hợp AI Agent trả lời Fanpage
- Nhóm: Chăm sóc & liên lạc | Actor: Tư vấn | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: AI Agent Fanpage hiện chưa có; chỉ yêu cầu hệ thống có sẵn cổng kết nối để gắn vào sau (hội thoại và lead về CRM).
- User story [PROPOSED]: Với vai trò Tư vấn, tôi cần tích hợp ai agent trả lời fanpage để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-19): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-19 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A22:G22.

#### CRM-20 — Kịch bản tự động hoá (Workflow)
- Nhóm: Chăm sóc & liên lạc | Actor: Marketing, CSKH | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Kích hoạt theo sự kiện: nhắc học thử, chúc sinh nhật, nhắc học phí, tái đăng ký, hỏi ý kiến sau khoá.
- User story [PROPOSED]: Với vai trò Marketing, CSKH, tôi cần kịch bản tự động hoá (workflow) để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-20): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-20 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A23:G23.

#### CRM-21 — Quản lý công việc & nhắc việc
- Nhóm: Chăm sóc & liên lạc | Actor: Tất cả | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Giao việc, deadline, thông báo trong ứng dụng/email.
- User story [PROPOSED]: Với vai trò Tất cả, tôi cần quản lý công việc & nhắc việc để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-21): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-21 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A24:G24.

#### CRM-22 — Quản lý khiếu nại / phản hồi
- Nhóm: Chăm sóc & liên lạc | Actor: CSKH | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Phiếu hỗ trợ, SLA, trạng thái xử lý.
- User story [PROPOSED]: Với vai trò CSKH, tôi cần quản lý khiếu nại / phản hồi để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-22): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-22 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A25:G25.

#### CRM-23 — Khảo sát hài lòng (CSAT/NPS)
- Nhóm: Chăm sóc & liên lạc | Actor: CSKH | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Gửi khảo sát sau buổi/khoá, tổng hợp điểm.
- User story [PROPOSED]: Với vai trò CSKH, tôi cần khảo sát hài lòng (csat/nps) để đáp ứng nghiệp vụ chăm sóc & liên lạc.
- Nghiệm thu [PROPOSED] (TC-CRM-23): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-23 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A26:G26.

#### CRM-24 — Quản lý đăng ký & hợp đồng
- Nhóm: Học vụ – Tài chính | Actor: Tư vấn, Kế toán | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Tạo đơn đăng ký, hợp đồng điện tử/ký số, trạng thái.
- User story [PROPOSED]: Với vai trò Tư vấn, Kế toán, tôi cần quản lý đăng ký & hợp đồng để đáp ứng nghiệp vụ học vụ – tài chính.
- Nghiệm thu [PROPOSED] (TC-CRM-24): Dữ liệu hợp lệ cập nhật đúng hồ sơ và số dư; thao tác lặp không tạo khoản thu trùng; thay đổi có audit. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-24 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A27:G27.

#### CRM-25 — Bảng giá, gói học phí, ưu đãi
- Nhóm: Học vụ – Tài chính | Actor: Kế toán | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Học phí theo khoá/buổi/combo, mã giảm giá, anh chị em, đóng sớm.
- User story [PROPOSED]: Với vai trò Kế toán, tôi cần bảng giá, gói học phí, ưu đãi để đáp ứng nghiệp vụ học vụ – tài chính.
- Nghiệm thu [PROPOSED] (TC-CRM-25): Dữ liệu hợp lệ cập nhật đúng hồ sơ và số dư; thao tác lặp không tạo khoản thu trùng; thay đổi có audit. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-25 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A28:G28.

#### CRM-26 — Thu học phí & công nợ
- Nhóm: Học vụ – Tài chính | Actor: Kế toán | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Phiếu thu, trả góp, nhắc nợ, bảo lưu, hoàn phí.
- User story [PROPOSED]: Với vai trò Kế toán, tôi cần thu học phí & công nợ để đáp ứng nghiệp vụ học vụ – tài chính.
- Nghiệm thu [PROPOSED] (TC-CRM-26): Dữ liệu hợp lệ cập nhật đúng hồ sơ và số dư; thao tác lặp không tạo khoản thu trùng; thay đổi có audit. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-26 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A29:G29.

#### CRM-27 — Xuất hoá đơn điện tử
- Nhóm: Học vụ – Tài chính | Actor: Kế toán | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Kết nối nhà cung cấp hoá đơn điện tử.
- User story [PROPOSED]: Với vai trò Kế toán, tôi cần xuất hoá đơn điện tử để đáp ứng nghiệp vụ học vụ – tài chính.
- Nghiệm thu [PROPOSED] (TC-CRM-27): Dữ liệu hợp lệ cập nhật đúng hồ sơ và số dư; thao tác lặp không tạo khoản thu trùng; thay đổi có audit. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-27 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A30:G30.

#### CRM-28 — Đối soát thanh toán
- Nhóm: Học vụ – Tài chính | Actor: Kế toán | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Khớp giao dịch ngân hàng/cổng thanh toán.
- User story [PROPOSED]: Với vai trò Kế toán, tôi cần đối soát thanh toán để đáp ứng nghiệp vụ học vụ – tài chính.
- Nghiệm thu [PROPOSED] (TC-CRM-28): Dữ liệu hợp lệ cập nhật đúng hồ sơ và số dư; thao tác lặp không tạo khoản thu trùng; thay đổi có audit. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-28 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A31:G31.

#### CRM-29 — Quản lý lớp, lịch, phòng, giáo viên
- Nhóm: Quản lý lớp học | Actor: Học vụ | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Xếp lịch, chống trùng phòng/giáo viên, quản lý nhiều cơ sở.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần quản lý lớp, lịch, phòng, giáo viên để đáp ứng nghiệp vụ quản lý lớp học.
- Nghiệm thu [PROPOSED] (TC-CRM-29): Thao tác cập nhật đúng lớp/buổi và học viên; xung đột lịch hoặc dữ liệu ngoài phạm vi bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-29 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A32:G32.

#### CRM-30 — Điểm danh & buổi học bù
- Nhóm: Quản lý lớp học | Actor: Giáo viên, Học vụ | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Điểm danh trên web/di động, bảo lưu buổi, học bù.
- User story [PROPOSED]: Với vai trò Giáo viên, Học vụ, tôi cần điểm danh & buổi học bù để đáp ứng nghiệp vụ quản lý lớp học.
- Nghiệm thu [PROPOSED] (TC-CRM-30): Thao tác cập nhật đúng lớp/buổi và học viên; xung đột lịch hoặc dữ liệu ngoài phạm vi bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-30 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A33:G33.

#### CRM-31 — Chuyển lớp, bảo lưu, nghỉ học
- Nhóm: Quản lý lớp học | Actor: Học vụ | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Quy trình và lịch sử thay đổi.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần chuyển lớp, bảo lưu, nghỉ học để đáp ứng nghiệp vụ quản lý lớp học.
- Nghiệm thu [PROPOSED] (TC-CRM-31): Thao tác cập nhật đúng lớp/buổi và học viên; xung đột lịch hoặc dữ liệu ngoài phạm vi bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-31 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A34:G34.

#### CRM-32 — Quản lý thiết bị & kit học tập
- Nhóm: Quản lý lớp học | Actor: Học vụ | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Kho LEGO/robot, cho mượn, bảo trì, kiểm kê.
- User story [PROPOSED]: Với vai trò Học vụ, tôi cần quản lý thiết bị & kit học tập để đáp ứng nghiệp vụ quản lý lớp học.
- Nghiệm thu [PROPOSED] (TC-CRM-32): Thao tác cập nhật đúng lớp/buổi và học viên; xung đột lịch hoặc dữ liệu ngoài phạm vi bị chặn. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-32 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A35:G35.

#### CRM-33 — Hồ sơ giáo viên & nhân viên
- Nhóm: Nhân sự trung tâm | Actor: Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Hợp đồng, chứng chỉ, lịch dạy.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần hồ sơ giáo viên & nhân viên để đáp ứng nghiệp vụ nhân sự trung tâm.
- Nghiệm thu [PROPOSED] (TC-CRM-33): Dữ liệu đúng nhân sự và kỳ; chỉ người được cấp quyền xem hoặc duyệt; sửa sau khóa kỳ có kiểm soát. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-33 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A36:G36.

#### CRM-34 — Chấm công, tính lương, hoa hồng tư vấn
- Nhóm: Nhân sự trung tâm | Actor: Kế toán, Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Tính theo buổi dạy, KPI, hoa hồng tuyển sinh.
- User story [PROPOSED]: Với vai trò Kế toán, Quản lý, tôi cần chấm công, tính lương, hoa hồng tư vấn để đáp ứng nghiệp vụ nhân sự trung tâm.
- Nghiệm thu [PROPOSED] (TC-CRM-34): Dữ liệu đúng nhân sự và kỳ; chỉ người được cấp quyền xem hoặc duyệt; sửa sau khóa kỳ có kiểm soát. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-34 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A37:G37.

#### CRM-35 — KPI theo phòng ban
- Nhóm: Nhân sự trung tâm | Actor: Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Gắn với JD & KPI framework của trung tâm.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần kpi theo phòng ban để đáp ứng nghiệp vụ nhân sự trung tâm.
- Nghiệm thu [PROPOSED] (TC-CRM-35): Dữ liệu đúng nhân sự và kỳ; chỉ người được cấp quyền xem hoặc duyệt; sửa sau khóa kỳ có kiểm soát. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-35 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A38:G38.

#### CRM-36 — Quản lý chiến dịch
- Nhóm: Marketing | Actor: Marketing | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Ngân sách, kênh, kết quả, ROI, liên kết lead–doanh thu.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần quản lý chiến dịch để đáp ứng nghiệp vụ marketing.
- Nghiệm thu [PROPOSED] (TC-CRM-36): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-36 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A39:G39.

#### CRM-37 — Chương trình giới thiệu (referral)
- Nhóm: Marketing | Actor: Marketing | Ưu tiên: Có thể có | Giai đoạn: P3.
- Yêu cầu [SOURCE]: Mã giới thiệu, thưởng cho phụ huynh/học viên.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần chương trình giới thiệu (referral) để đáp ứng nghiệp vụ marketing.
- Nghiệm thu [PROPOSED] (TC-CRM-37): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-37 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A40:G40.

#### CRM-38 — Dashboard điều hành
- Nhóm: Báo cáo & phân tích | Actor: Giám đốc | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Lead, tỷ lệ chuyển đổi, doanh thu, sĩ số, tái đăng ký theo thời gian/cơ sở.
- User story [PROPOSED]: Với vai trò Giám đốc, tôi cần dashboard điều hành để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-CRM-38): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-38 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A41:G41.

#### CRM-39 — Báo cáo hiệu suất tư vấn viên
- Nhóm: Báo cáo & phân tích | Actor: Quản lý | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Số lead, cuộc gọi, chốt, doanh thu theo người.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần báo cáo hiệu suất tư vấn viên để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-CRM-39): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-39 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A42:G42.

#### CRM-40 — Báo cáo hiệu quả kênh/chiến dịch
- Nhóm: Báo cáo & phân tích | Actor: Marketing | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Chi phí mỗi lead, mỗi học viên (CAC), tỷ lệ chuyển đổi theo nguồn.
- User story [PROPOSED]: Với vai trò Marketing, tôi cần báo cáo hiệu quả kênh/chiến dịch để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-CRM-40): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-40 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A43:G43.

#### CRM-41 — Báo cáo tài chính
- Nhóm: Báo cáo & phân tích | Actor: Kế toán | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Doanh thu, công nợ, dòng tiền theo khoá/cơ sở.
- User story [PROPOSED]: Với vai trò Kế toán, tôi cần báo cáo tài chính để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-CRM-41): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-41 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A44:G44.

#### CRM-42 — Xuất báo cáo Excel/PDF, báo cáo định kỳ qua email
- Nhóm: Báo cáo & phân tích | Actor: Quản lý | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Lập lịch gửi tự động.
- User story [PROPOSED]: Với vai trò Quản lý, tôi cần xuất báo cáo excel/pdf, báo cáo định kỳ qua email để đáp ứng nghiệp vụ báo cáo & phân tích.
- Nghiệm thu [PROPOSED] (TC-CRM-42): Kết quả khớp dữ liệu mẫu theo bộ lọc và phạm vi quyền; không có dữ liệu hiển thị trạng thái trống. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-42 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A45:G45.

#### CRM-43 — Phân quyền theo vai trò & cơ sở
- Nhóm: Hệ thống | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Admin, Quản lý, Tư vấn, Học vụ, Kế toán, Giáo viên, Marketing.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần phân quyền theo vai trò & cơ sở để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-43): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-43 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A46:G46.

#### CRM-44 — Nhật ký hoạt động (audit log)
- Nhóm: Hệ thống | Actor: Quản trị | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Ai làm gì, khi nào.
- User story [PROPOSED]: Với vai trò Quản trị, tôi cần nhật ký hoạt động (audit log) để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-44): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-44 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A47:G47.

#### CRM-45 — Ứng dụng di động / PWA cho nhân viên
- Nhóm: Hệ thống | Actor: Tư vấn, Giáo viên | Ưu tiên: Nên có | Giai đoạn: P2.
- Yêu cầu [SOURCE]: Xem lead, gọi, ghi chú, điểm danh trên điện thoại.
- User story [PROPOSED]: Với vai trò Tư vấn, Giáo viên, tôi cần ứng dụng di động / pwa cho nhân viên để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-45): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-45 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A48:G48.

#### CRM-46 — Import/Export dữ liệu & API
- Nhóm: Hệ thống | Actor: IT | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Nhập từ Excel/Google Sheets; REST API/Webhook mở.
- User story [PROPOSED]: Với vai trò IT, tôi cần import/export dữ liệu & api để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-46): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-46 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A49:G49.

#### CRM-47 — Sao lưu & bảo mật dữ liệu
- Nhóm: Hệ thống | Actor: IT | Ưu tiên: Bắt buộc | Giai đoạn: P1.
- Yêu cầu [SOURCE]: Sao lưu tự động, mã hoá, tuân thủ NĐ 13/2023 (dữ liệu trẻ em).
- User story [PROPOSED]: Với vai trò IT, tôi cần sao lưu & bảo mật dữ liệu để đáp ứng nghiệp vụ hệ thống.
- Nghiệm thu [PROPOSED] (TC-CRM-47): Người dùng đúng quyền thực hiện chức năng với dữ liệu hợp lệ theo mô tả; kết quả được lưu/hiển thị đúng đối tượng; lỗi có thông báo và không làm hỏng dữ liệu hiện có. Kiểm tra riêng từng khả năng được liệt kê trong yêu cầu nguồn.
- Truy vết: UI-CRM-47 (điểm chức năng, không nhất thiết là màn riêng); S2/CRM!A50:G50.

### 8.4 Tích hợp

#### INT-01 — PSE ONE – phần mềm quản lý trung tâm (đang dùng)
- Nhóm: Hệ thống hiện có; áp dụng: CRM, LMS; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Chuyển dữ liệu hoặc đồng bộ; phương án (thay thế hay tích hợp) do bên thứ 3 đề xuất.
- Nghiệm thu [PROPOSED] (TC-INT-01): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A4:G4.

#### INT-02 — VNPay / MoMo / ZaloPay / VietQR
- Nhóm: Cổng thanh toán; áp dụng: Website, CRM, LMS; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Thanh toán học phí, đối soát.
- Nghiệm thu [PROPOSED] (TC-INT-02): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A5:G5.

#### INT-03 — Facebook Fanpage, Messenger, Lead Ads
- Nhóm: Mạng xã hội; áp dụng: CRM, Website; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Nhận lead, hộp thư hợp nhất.
- Nghiệm thu [PROPOSED] (TC-INT-03): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A6:G6.

#### INT-04 — Zalo OA / ZNS
- Nhóm: Mạng xã hội; áp dụng: CRM, LMS; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Gửi thông báo, nhắc lịch, nhắn tin.
- Nghiệm thu [PROPOSED] (TC-INT-04): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A7:G7.

#### INT-05 — TikTok (kênh Thầy Đức 8-bit)
- Nhóm: Mạng xã hội; áp dụng: Website, CRM; ưu tiên: Nên có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Nhúng video, lead form.
- Nghiệm thu [PROPOSED] (TC-INT-05): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A8:G8.

#### INT-06 — AI Agent trả lời Fanpage (dự kiến, chưa có)
- Nhóm: AI; áp dụng: CRM; ưu tiên: Có thể có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Chỉ cần cổng kết nối để gắn vào sau.
- Nghiệm thu [PROPOSED] (TC-INT-06): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A9:G9.

#### INT-07 — Zoom / Google Meet
- Nhóm: Học trực tuyến; áp dụng: LMS; ưu tiên: Có thể có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Dạy online (tuỳ chọn về sau).
- Nghiệm thu [PROPOSED] (TC-INT-07): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A10:G10.

#### INT-08 — Phần mềm học coding & robotics bên ngoài
- Nhóm: Học liệu; áp dụng: LMS; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Mở/liên kết từ bài học, SSO nếu phần mềm hỗ trợ.
- Nghiệm thu [PROPOSED] (TC-INT-08): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A11:G11.

#### INT-09 — Google Analytics 4, Tag Manager, Meta Pixel
- Nhóm: Phân tích; áp dụng: Website, CRM; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Theo dõi chuyển đổi, nguồn lead.
- Nghiệm thu [PROPOSED] (TC-INT-09): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A12:G12.

#### INT-10 — Google Workspace (Calendar, Sheets, Drive)
- Nhóm: Văn phòng; áp dụng: CRM, LMS; ưu tiên: Nên có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Đồng bộ lịch, import/export.
- Nghiệm thu [PROPOSED] (TC-INT-10): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A13:G13.

#### INT-11 — Hoá đơn điện tử (VNPT/Viettel/MISA...)
- Nhóm: Kế toán; áp dụng: CRM; ưu tiên: Nên có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Xuất hoá đơn tự động.
- Nghiệm thu [PROPOSED] (TC-INT-11): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A14:G14.

#### INT-12 — Tổng đài/VoIP (nếu dùng)
- Nhóm: Tổng đài; áp dụng: CRM; ưu tiên: Có thể có; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Click-to-call, ghi âm.
- Nghiệm thu [PROPOSED] (TC-INT-12): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A15:G15.

#### INT-13 — Dịch vụ gửi email (SendGrid/Amazon SES...)
- Nhóm: Email; áp dụng: Tất cả; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Email giao dịch và marketing.
- Nghiệm thu [PROPOSED] (TC-INT-13): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A16:G16.

#### INT-14 — CRM ⇄ LMS ⇄ Website
- Nhóm: Đồng bộ nội bộ; áp dụng: Tất cả; ưu tiên: Bắt buộc; giai đoạn: TBD.
- Yêu cầu [SOURCE]: Một hồ sơ học viên duy nhất (single source of truth).
- Nghiệm thu [PROPOSED] (TC-INT-14): kiểm thử kết nối được cấp quyền với dữ liệu mẫu, lỗi kết nối được ghi nhận, thử lại không nhân đôi dữ liệu; xác nhận hợp đồng API trước triển khai.
- Nguồn: S2/Tích hợp!A17:G17.

## 9. Bổ sung từ khảo sát và xử lý chênh lệch
| ID | Yêu cầu / quyết định cần xác nhận | Liên kết | Đề xuất |
|---|---|---|---|
| GAP-01 | Test đầu vào học thử, ghi năng lực và đề xuất lớp | CRM-11, LMS-27 | P1; tư vấn xem kết quả, giáo viên nhập, học vụ xác nhận lớp |
| GAP-02 | Kho theo từng tiết, check-in/out, tình trạng trước/sau | CRM-32 | Cân nhắc nâng P2 lên P1 vì rủi ro mất/hỏng; chưa đổi baseline |
| GAP-03 | Chấm công văn phòng theo giờ, giáo viên theo tiết; 4 bậc lương | CRM-34 | P2, cấu hình mức theo hiệu lực, duyệt kỳ |
| GAP-04 | AI tạo ngân hàng câu hỏi/bài tập/đề thi | LMS-26, LMS-27 | Chưa có ID riêng trong Excel; đề xuất P3, giáo viên duyệt trước phát hành |
| GAP-05 | HTML học liệu, hạn chế tải và chia sẻ | LMS-13, LMS-14, LMS-02 | P1; lọc HTML, URL có thời hạn, kiểm tra quyền theo buổi |
| GAP-06 | Quản lý xác nhận lead trước chia tự động | CRM-05 | Hàng chờ xác nhận, luật phân sau duyệt; cần chốt |
| GAP-07 | Tái ký và chăm sóc sau khóa | CRM-20, LMS-40 | P1 theo dõi thủ công trên CRM; tự động hóa P2 |
| GAP-08 | Rubric dùng khi chấm dự án P1 nhưng tùy chỉnh P2 | LMS-25, LMS-28 | P1 rubric mẫu; P2 cấu hình nâng cao |
| GAP-09 | Thanh toán INT-02 bắt buộc nhưng giao diện P2 | WEB-16, LMS-39 | Xác nhận tích hợp P2 hay nâng P1 |
| GAP-10 | P1 ghi danh trả phí nhưng bán tự học P3 | LMS-16, LMS-05 | P1 ghi danh học phí tại trung tâm; P3 tự mua khóa online |
| GAP-11 | API mở CRM P1, LMS P2 | CRM-46, LMS-49 | P1 API nội bộ/tích hợp thiết yếu; P2 mở rộng công khai |
| GAP-12 | TikTok lead P1 nhưng tích hợp INT-05 nên có | CRM-04, INT-05 | Xác minh API; nhập thủ công/import nếu chưa khả dụng |

## 10. Đặc tả màn hình trọng yếu [PROPOSED]
| Screen | Thành phần và thao tác chính | Quyền | Liên kết |
|---|---|---|---|
| SCR-01 Website | Trang chủ, chương trình, lọc tuổi/cơ sở, chi tiết, form tư vấn | Công chúng | WEB-01–05, WEB-13 |
| SCR-02 Lead inbox | Danh sách, nguồn, người phụ trách, trùng, phân lead, lọc, tìm | Marketing/quản lý/tư vấn theo phạm vi | CRM-04–09 |
| SCR-03 Hồ sơ 360 | Thông tin phụ huynh/con, lịch sử, học thử, ghi danh, học phí, tác vụ | Tư vấn/CSKH/học vụ theo quyền | CRM-11–15, CRM-21 |
| SCR-04 Lịch | Tuần/tháng, lớp, phòng, giáo viên, đổi ca, cảnh báo xung đột | Học vụ | CRM-29–31 |
| SCR-05 Buổi dạy | Bài hôm nay, trình chiếu, điểm danh, nhật ký, bài tập | Giáo viên | LMS-01–03, LMS-20, LMS-37 |
| SCR-06 Kho học liệu | Cây chương trình, tìm kiếm, phiên bản, xem trước, duyệt | Quản lý đào tạo/giáo viên | LMS-11–14 |
| SCR-07 Học viên | Lịch, bài học, bài tập, nộp dự án, kết quả, chứng chỉ | Học viên | LMS-25–33 |
| SCR-08 Phụ huynh | Chọn con, tiến độ, nhận xét, lịch, phản hồi, học phí P2 | Phụ huynh | LMS-07, LMS-35–40 |
| SCR-09 Kho | Tồn theo cơ sở, phiếu theo tiết, quét mã nếu có, trả, sự cố | Học vụ/kho | CRM-32 |
| SCR-10 Tài chính | Khoản thu, phiếu thu, công nợ, hoàn phí, đối soát | Kế toán | CRM-24–28 |
| SCR-11 Nhân sự | Hồ sơ, lịch công, bậc lương, kỳ lương, duyệt | Quản lý/kế toán | CRM-33–35 |
| SCR-12 Điều hành | KPI, bộ lọc thời gian/cơ sở, drill-down | Quản lý | CRM-38–42, LMS-43–45 |
| SCR-13 Admin | Tài khoản, quyền, cơ sở, tích hợp, audit | Admin | CRM-01, CRM-43–47 |
| SCR-14 CMS | Trang, bài, media, menu, form, duyệt và xuất bản | Biên tập/admin | WEB-28–32 |
Mọi màn có trạng thái loading, empty, lỗi, thành công, không quyền; danh sách có phân trang, lọc và tìm kiếm khi phù hợp. Form giữ dữ liệu khi lỗi, báo lỗi tại trường; hành động tài chính/xóa/công bố có xác nhận. Mobile ưu tiên điểm danh, nhật ký, tra cứu và cổng phụ huynh. Thiết kế chi tiết và wireframe chưa được duyệt.

## 11. Mô hình dữ liệu logic [PROPOSED]
| Entity | Trường chính (logic) | Quan hệ / chủ sở hữu |
|---|---|---|
| Branch | id, name, status | CRM; cơ sở 1-n lớp |
| User/RoleGrant | id, role, scope, status | IAM; quyền theo cơ sở/đối tượng |
| Guardian/Student/GuardianLink | id, contact, birthDate, consent, linkStatus | CRM; liên kết n-n có xác minh |
| Lead/Interaction | id, source, UTM, owner, stage, contact, timestamp | CRM; lead n-1 người phụ trách |
| Program/Course/Chapter/LessonVersion | id, title, level, version, publishStatus | LMS; cây chương trình |
| Class/Session/Enrollment | id, branch, course, teacher, room, start/end, status | Học vụ; ghi danh nối lớp-học viên |
| Attendance | sessionId, studentId, status, recordedBy | Học vụ; duy nhất theo buổi/học viên |
| Assignment/Submission/Grade | id, enrollmentId, attempt, score, feedback, status | LMS; bài nộp nhiều lần theo cấu hình |
| LearningLog/Certificate | id, studentId, sessionId, content, publishedAt, status | LMS |
| Contract/Receivable/Payment | id, studentId, amount, currency, status, externalRef | CRM tài chính; giao dịch bất biến |
| Asset/StockItem/Loan/LoanLine | id, branch, session, quantity, condition, status | Kho; phiếu gắn buổi |
| Employee/WorkRecord/PayrollPeriod | id, employeeId, sessionId, hours, grade, status | Nhân sự; khóa kỳ |
| Consent/AuditEvent/Notification | id, subject, purpose, actor, time, status | Hệ thống; truy cập hạn chế |
ID bắt buộc, không tái sử dụng; thời gian lưu UTC và hiển thị múi giờ Việt Nam; tiền VND theo đơn vị đồng; số lượng không âm; số điện thoại chuẩn hóa nhưng không dùng làm khóa học viên. Chính sách lưu/xóa và trường bắt buộc chi tiết cần xác nhận. Dữ liệu nhạy cảm không xuất hiện trong log kỹ thuật.

## 12. Tích hợp và chuyển đổi dữ liệu [PROPOSED]
Danh mục INT-01–14 ở mục 8. Tích hợp bên ngoài cần xác minh quyền API, chi phí, hạn mức, webhook, sandbox, điều khoản trẻ em và dữ liệu được phép trao đổi. Webhook xác thực chữ ký, khóa chống trùng, retry có giới hạn, hàng chờ lỗi và đối soát thủ công. Không đánh dấu thanh toán thành công chỉ từ redirect trình duyệt.

Migration PSE: khảo sát export → ánh xạ trường và mã cũ → chạy thử trên dữ liệu đã bảo vệ → báo cáo lỗi/trùng → đối soát số học viên, lớp, công nợ → phê duyệt → chuyển chính thức → kiểm tra sau chuyển. Giữ bản sao nguồn, kế hoạch rollback và xác định hệ thống chủ trong thời gian chuyển. Chưa có dữ liệu mẫu hoặc quyền API để xác nhận khả thi.

## 13. Phi chức năng, an toàn và vận hành [PROPOSED]
| ID | Yêu cầu | Phương pháp nghiệm thu |
|---|---|---|
| NFR-01 | Hiệu năng: đề xuất p95 dưới 2 giây cho thao tác thông thường, loại trừ upload/video và dịch vụ ngoài; tải đồng thời TBD | Load test theo kịch bản lớp học và giờ cao điểm |
| NFR-02 | Sao lưu tự động, RPO/RTO TBD | Khôi phục thử và đối soát dữ liệu |
| NFR-03 | TLS, mã hóa dữ liệu nhạy cảm, quản lý secret, MFA cho quyền cao | Kiểm tra cấu hình và truy cập trái phép |
| NFR-04 | Phân quyền đối tượng/cơ sở, chống IDOR, kiểm tra upload, XSS/CSRF, giới hạn tần suất | Kiểm thử bảo mật và quyền chéo |
| NFR-05 | Responsive, bàn phím, tương phản và nhãn form; đề xuất WCAG 2.2 AA cho luồng chính | Kiểm thử thiết bị và accessibility |
| NFR-06 | Audit, cảnh báo lỗi tích hợp, theo dõi tác vụ nền | Mô phỏng lỗi và kiểm tra truy vết |
| NFR-07 | Bảo vệ học liệu bằng quyền máy chủ, URL hết hạn, watermark nếu phù hợp | Thử truy cập ngoài lớp, URL hết hạn; không cam kết chống sao chép tuyệt đối |
| NFR-08 | An toàn trẻ em, đồng ý phụ huynh, tối thiểu hóa dữ liệu, kiểm duyệt nội dung | Kiểm tra liên kết con, thu hồi đồng ý, xuất/xóa theo chính sách |
Nguồn đề cập NĐ 13/2023; cần chuyên gia pháp lý rà soát quy định hiện hành tại thời điểm triển khai, không coi tài liệu này là chứng nhận tuân thủ.

## 14. AI [PROPOSED, P3 cần duyệt]
AI tạo bản nháp câu hỏi/đề/bài tập theo mục tiêu và độ tuổi; giáo viên kiểm tra đáp án, độ khó, nội dung trước công bố. Không gửi dữ liệu định danh trẻ em cho mô hình khi chưa có cơ sở và phê duyệt. Trợ lý học viên giới hạn phạm vi giáo trình, không tự chấm điểm quyết định hoặc tư vấn ngoài phạm vi; có báo cáo nội dung, fallback và kiểm soát chi phí. AI Fanpage chỉ chuẩn bị hợp đồng tích hợp, không giả định agent đã tồn tại. Model, ngân sách, bộ đánh giá và ngưỡng chất lượng TBD.

## 15. Thông báo và báo cáo [PROPOSED]
| Sự kiện | Người nhận | Kênh / hành động |
|---|---|---|
| Lead mới/chưa xử lý | Tư vấn/quản lý | In-app; mở lead |
| Học thử, đổi lịch | Phụ huynh/giáo viên | In-app, Zalo/email theo cấu hình; xem lịch |
| Nhật ký công bố | Phụ huynh | In-app; xem đúng con |
| Công nợ đến hạn | Phụ huynh/kế toán | Kênh đã đồng ý; xem khoản thu |
| Sắp kết thúc khóa | CSKH | Tác vụ tái ký |
| Học cụ chưa trả | Học vụ/giáo viên | In-app; mở phiếu |
| Kỳ công cần duyệt | Quản lý | In-app; mở kỳ |
Chống gửi trùng theo sự kiện/người nhận/kênh; ghi trạng thái gửi, không gửi dữ liệu nhạy cảm trong nội dung công khai. Thời điểm nhắc và mẫu tin TBD. Báo cáo CRM/LMS dùng công thức mục 3; doanh thu ghi nhận và tiền thực thu tách biệt; CAC = chi phí chiến dịch / học viên mới quy thuộc, mẫu số 0 hiển thị N/A. Quy tắc attribution và doanh thu TBD.

## 16. Kiểm thử, UAT và release gate
Mỗi TC theo mục 8 phải có dữ liệu thử, bước thực hiện, kết quả mong đợi, kết quả thực tế và bằng chứng. Các kịch bản xuyên module bắt buộc:
| ID | Given / When / Then | Truy vết |
|---|---|---|
| E2E-01 | Form hợp lệ / gửi hai lần / không mất nguồn và không nhân đôi hồ sơ ngoài ý muốn | BP-01, WEB-13, CRM-06 |
| E2E-02 | Giáo viên có lịch / đổi người dạy / quyền cũ thu hồi, quyền mới đúng tiết | BP-02, LMS-02 |
| E2E-03 | Phiếu mượn 10 kit / trả 9 / còn 1 chưa đối soát, có sự cố | BP-03, CRM-32 |
| E2E-04 | Khoản thu đang chờ / webhook lặp / chỉ một giao dịch được ghi | BP-04, INT-02 |
| E2E-05 | Phụ huynh A / truy cập ID con B / từ chối và không lộ dữ liệu | BR-08, LMS-07 |
| E2E-06 | Bài đã công bố / sửa phiên bản / buổi cũ vẫn tham chiếu phiên bản cũ | BR-04, LMS-14 |
| E2E-07 | Giáo viên nghỉ việc / khóa tài khoản / không đăng nhập, lớp bàn giao, lịch sử còn | CRM-43, BR-12 |
| E2E-08 | Kỳ công đã khóa / sửa tiết / không sửa trực tiếp, tạo điều chỉnh có duyệt | BP-06 |
| E2E-09 | Import có dòng lỗi / chạy thử / báo dòng lỗi, không ghi trùng khi chạy lại | CRM-03 |
Release gate: tất cả Must trong phạm vi phát hành có tiêu chí và UAT đạt; không còn lỗi Critical/High chưa được chấp nhận; kiểm thử quyền, backup restore, migration và rollback đạt; đại diện nghiệp vụ ký duyệt. Chưa thực hiện kiểm thử phần mềm trong bản PRD này.

## 17. Roadmap và phụ thuộc

Baseline Excel: 143 mã, gồm 129 chức năng và 14 tích hợp. Phân kỳ chức năng: P1: 76, P2: 39, P3: 14.

- P1: nền tảng quyền, hồ sơ chung, migration, website/CMS, tuyển sinh, học vụ, học phí, LMS tại lớp, cổng phụ huynh và báo cáo cơ bản. Kho theo tiết cần quyết định nâng ưu tiên.
- P2: kho, nhân sự, KPI, tự động hóa chăm sóc, thanh toán online, mở rộng CMS và trải nghiệm di động theo baseline.
- P3: bán khóa tự học, lớp online, code editor, mô phỏng, AI, thi online và mở rộng tùy nhu cầu.
- Trình tự đề xuất: xác nhận nghiệp vụ → prototype → nền tảng dữ liệu/quyền → CRM và lịch → LMS/cổng → tích hợp → migration/UAT → pilot một cơ sở → mở rộng. Không cam kết lịch hoặc ngân sách khi chưa ước lượng.

## 18. Audit, rủi ro và câu hỏi cần chốt
| ID | Mức | Vấn đề / câu hỏi | Chủ trì đề xuất |
|---|---|---|---|
| Q01 | High | FutureTech hay 8-bit là thương hiệu chính thức? PSE hay VSD? | Giám đốc |
| Q02 | Critical | Thay thế PSE hay đồng bộ; có export/API và dữ liệu mẫu không? | IT/học vụ |
| Q03 | High | Kho theo tiết có nâng lên P1? Quản lý theo serial hay số lượng kit? | Học vụ |
| Q04 | High | Điều kiện ghi danh, học bù, bảo lưu, chuyển lớp, hoàn phí, tái ký? | Học vụ/kế toán |
| Q05 | High | Bảng giá, ưu đãi, bậc lương, công thức KPI và thưởng? | Kế toán/quản lý |
| Q06 | High | Quyền học liệu theo thời gian nào; cho tải offline không? | Quản lý đào tạo |
| Q07 | Critical | Xác minh phụ huynh, đồng ý trẻ em, lưu giữ/xóa và công bố ảnh? | Pháp lý/quản lý |
| Q08 | High | Kênh tích hợp có tài khoản/API nào, chi phí và quyền truy cập? | IT/marketing |
| Q09 | High | Chốt P1/P2 cho thanh toán, rubric, API, test đầu vào và AI tạo đề? | Product owner |
| Q10 | Medium | Mẫu nhật ký, chứng chỉ, rubric, bài test đầu vào và chuẩn hoàn thành? | Đào tạo |
| Q11 | High | Tải đồng thời, SLA, RPO/RTO, ngân sách và lịch triển khai? | IT/giám đốc |
| Q12 | Medium | Năm hoạt động, thành tích quốc tế và thông tin công khai được phép dùng? | Marketing |
| Q13 | Medium | LMS-19 không xuất hiện trong Excel: bỏ mã có chủ đích hay thiếu dòng? | Product owner |
Rủi ro chính: API ngoài không hỗ trợ (giảm thiểu bằng sandbox và phương án nhập tay); dữ liệu migration sai (đối soát và rollback); rò rỉ học liệu/dữ liệu trẻ em (quyền đối tượng, audit, kiểm thử); scope creep (khóa baseline từng release); giáo viên khó dùng (pilot và prototype); chênh lệch kho (phiếu theo tiết, kiểm đếm). Xác suất và người chịu trách nhiệm chính thức TBD.

## 19. Glossary và change log
CRM: quản lý quan hệ khách hàng; LMS: quản lý học tập; CMS: quản trị nội dung; Lead: khách hàng tiềm năng; Ghi danh: liên kết học viên với lớp/khóa; Buổi: lần dạy theo lịch thực tế; RBAC: quyền theo vai trò; UAT: nghiệm thu người dùng; P1/P2/P3: phân kỳ nguồn; SSO: đăng nhập một lần; RPO/RTO: mục tiêu mất dữ liệu/thời gian phục hồi.

v1.0-draft: hợp nhất hai nguồn, giữ nguyên mã và ưu tiên, bổ sung luồng nghiệp vụ, quyền, mô hình logic, nghiệm thu sơ bộ, ngoại lệ và danh sách quyết định. Không sửa file nguồn.

## 20. Quality gate tài liệu
Đã kiểm tra độ bao phủ danh mục Excel bằng mã nguồn; đã ghi nhận các mâu thuẫn và khoảng trống nổi bật. Chưa có xác nhận stakeholder, benchmark bên ngoài, wireframe chi tiết, hợp đồng API, quy tắc tài chính đầy đủ hoặc UAT thực tế. Tiêu chí từng chức năng ở mục 8 là baseline sơ bộ, cần phân rã thành test case cụ thể trước sprint. Không tự chấm 95/100 hoặc tuyên bố ready-to-build khi Q02/Q07 và các quyết định High còn mở.
