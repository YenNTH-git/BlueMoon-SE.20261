# Đối chiếu BRS BlueMoon 2.0

> Bảng dưới ghi tình trạng tại baseline `b0351da`, trước khi triển khai BRS 2.0. Tình trạng hiện hành tới V23 nằm ở [tiến độ](PROGRESS.md).

Baseline là `main` tại `b0351da`. BRS FINAL §1–7 là nguồn yêu cầu cho bản này. Mã US/TS và kết quả Sprint 1–3 trong các tài liệu cũ được giữ để truy vết lịch sử. Bảng dưới đây ghi tình trạng trước khi sửa.

| Mã BRS | Tình trạng baseline | Điểm cần xử lý |
| --- | --- | --- |
| APT-01, APT-02 | Sai một phần | `ApartmentService` trả ít trường cho thủ quỹ, thiếu tòa, chủ hộ, số người, hồ sơ và nợ chung. |
| APT-03–05 | Sai | `Apartments.jsx` và API cho sửa mã/tầng/diện tích, trạng thái active không biểu thị có người. Căn và nhân khẩu thiếu đồng bộ. |
| RES-01, RES-02 | Sai một phần | `HouseholdService`, `Households.jsx` có liên kết và tên, thiếu mã NK, điện thoại, vai trò, loại cư trú và xác minh theo BRS. |
| RES-03, RES-04 | Thiếu | Chưa có xác minh/xóa mềm và tính lại chủ hộ đúng BRS. Lịch sử biến động cũ giữ trong DB, đơn giản hóa luồng hiện hành. |
| FEE-01, FEE-02 | Sai một phần | `FeeTypes.jsx` và API thiếu mô tả, đơn vị, cấu hình công thức, giá đầu tiên và trạng thái giá. |
| FEE-03, FEE-04, FEE-05 | Sai một phần | `BillingPeriodService` có snapshot/tháng hiệu lực, thiếu lý do/phòng xung đột, phạm vi giá nguyên không âm và công thức đã cấu hình. |
| PER-01, PER-04 | Sai một phần | Thiếu tổng đã thu, còn lại và tỷ lệ toàn kỳ. |
| PER-02, PER-03 | Sai một phần | Có khóa chốt, nhưng sinh theo hộ hiệu lực đầu tháng, lập lại xóa dòng cũ, thiếu báo khoản bỏ qua; UI có hạn nộp. |
| DUE-01, DUE-02 | Sai một phần | `MandatoryCollections` chỉ đọc kỳ chốt, thiếu chủ hộ/snapshot/chi tiết, chung trang với lịch sử. |
| PAY-01, PAY-02 | Sai một phần | Form chỉ nhập số tiền, thiếu người nộp/phương thức và bước xác nhận đầy đủ. |
| PAY-03, PAY-04 | Có một phần | Có giao dịch DB, khóa số dư, mã chống lặp. Thiếu snapshot chứng từ và đường dẫn xem/in. |
| TXN-01–05 | Thiếu | Chỉ có lịch sử trong từng khoản bắt buộc. Thiếu lịch sử toàn hệ thống, chi tiết theo liên kết, CSV và phiếu cho thủ quỹ. |
| CAM-01, CAM-02 | Sai một phần | `CampaignService` thiếu mục đích/mục tiêu/thống kê/lịch sử, ngày hết hạn còn tùy chọn. |
| CAM-03, CAM-04 | Sai một phần | Đóng thủ công giữ giao dịch, chưa lưu thời điểm và tự đóng sau hạn. |
| CAM-05–07 | Sai một phần | Có nhận tiền góp với mã chống lặp, thiếu thông tin người nộp/phương thức, tổng và phiếu thu. |
| DASH-01, DASH-02 | Thiếu | `Overview.jsx` chỉ có điều hướng và kiểm tra dịch vụ. |
| REP-01–04 | Thiếu | `/bao-cao` là trang chờ. |
| ACC-01, ACC-02 | Đúng cơ bản | Xác thực server, cookie phiên, CSRF, logout và hai role có sẵn. |
| ACC-03 | Sai một phần | Có xác thực mật khẩu cũ và vô hiệu phiên. Thiếu kiểm tra xác nhận theo BRS và dùng ngưỡng 12 ký tự thay vì 8. |
| ACC-04, ACC-05, ACC-06 | Sai một phần | `AccountService` cho quản trị các role khác; trạng thái cũ dùng INACTIVE, chưa có ma trận chỉ quản trị CASHIER. |
| ACC-07, ACC-08 | Thiếu | Chưa có xóa mềm và reset mật khẩu CASHIER. |
| TECH-01, TECH-02 | Có một phần | Kiến trúc, theme và Spring Security giữ được. Cần đồng bộ quyền các endpoint mới và điều hướng. |
| TECH-03, TECH-04, TECH-05 | Có một phần | MySQL là nguồn chung, thu có transaction và chống lặp. Cần bỏ ghi đè khoản khi phát sinh lại và giữ snapshot người nộp/chứng từ. |
| TECH-06, TECH-07 | Có một phần | Giữ UI tiếng Việt, BCrypt và CSRF. Cần lỗi/empty/loading/xác nhận ở chức năng mới. |
| TECH-08, TECH-09 | Có một phần | Có Flyway V1–V5, script backup/restore và smoke Sprint 1–3. Cần migration giữ dữ liệu cũ và kiểm thử theo T01–T37. |

## Dữ liệu cũ cần rà soát

- Tình trạng active trước đây biểu thị hồ sơ đang hoạt động. Các căn không thể suy ra chắc chắn tình trạng cư trú được đưa vào diện rà soát và bỏ qua khi lập phí.
- Điện thoại, thông tin cư trú/xác minh, người nộp/phương thức, mục tiêu và thời điểm của quỹ cũ có thể thiếu. Chỉ hiển thị/di chuyển giá trị có nguồn thật. Giữ các tham chiếu và giao dịch gốc.
- Không tự suy công thức dựa trên tên phí cũ. Chỉ phát sinh phí có cấu hình và dữ liệu đầu vào, ghi rõ loại bị bỏ qua.
- Giữ hết các bản ghi `payment_reversals` lịch sử nếu có, tiếp tục loại giao dịch đã đảo từ tổng tiền hiệu lực. Không mở API hủy/hoàn tiền.

## Đối chiếu T01–T37

Các kịch bản đã chạy qua Vite proxy với backend chạy JAR và MySQL 8.4.13 cô lập. Kiểm thử thao tác giao diện dùng Edge headless. Các nghiệp vụ có kiểm thử API không mặc nhiên được coi là đã kiểm thử thủ công trên trình duyệt.

| Ca | Bằng chứng thực chạy |
| --- | --- |
| T01 | Housing smoke gọi API bằng CASHIER và UI smoke mở trực tiếp URL phí. |
| T02 | Payments smoke thử ghi phí và góp bằng ADMIN, cả hai bị chặn. |
| T03–T07 | Housing smoke đối chiếu cùng căn giữa hai role, chặn chuyển trống, thêm, xác minh và chặn chủ hộ thứ hai. |
| T08–T09 | Housing smoke xóa chủ hộ và chuyển trống. Payments smoke đối chiếu phiếu, người nộp và công nợ đã tạo trước khi xóa nhân khẩu/chuyển trống. |
| T10–T15 | Billing smoke kiểm tra loại trừ căn trống, giá 615.000/697.000, chặn xung đột, phát sinh bổ sung không trùng, cảnh báo thiếu và giữ trạng thái chốt. |
| T16–T17 | Payments smoke thu nợ ở kỳ chốt/căn trống và kiểm tra ADMIN chỉ đọc. UI smoke xem đủ cột và kiểm tra quyền nút Thu tiền. |
| T18–T22 | Payments smoke đối chiếu số dư, từ chối tiền sai/vượt dư, kiểm tra thu hết, yêu cầu gửi lại, thu đồng thời và lịch sử đúng khoản. History smoke kiểm tra chi tiết theo dueId. |
| T23–T26 | Payments smoke kiểm tra ngày kết thúc, góp vượt mục tiêu, đóng tay và tự đóng. T26 dùng quỹ hết hạn trong schema thử và kiểm tra DB sau yêu cầu ghi trực tiếp. |
| T27–T28 | API kiểm tra đọc lại phiếu và nhóm lịch sử theo đúng quỹ/căn. Edge bấm xác nhận góp, mở phiếu và in lại từ lịch sử; cùng mã/số tiền, không tăng số giao dịch. Edge xuất PDF thử. |
| T29 | History/reporting smoke đối chiếu KPI quản trị/thủ quỹ, tổng phí, tổng góp, dữ liệu cư trú và CSV với giao dịch. |
| T30–T35 | Housing/account smoke kiểm tra đổi mật khẩu, khóa, mở khóa, reset, trùng tên/role. Payments smoke xóa thủ quỹ đã thu rồi đọc lại phiếu và tên người thu. |
| T36–T37 | Kiểm tra phiên mới và tải lại ở housing, billing và UI smoke. UI smoke kiểm tra điều hướng theo role, trạng thái căn, kỳ/quỹ chốt và không có lệnh cũ ngoài phạm vi. |

Lệnh và điều kiện chạy lại ở [README](../README.md). Kết quả migration và phạm vi xác minh ở [tiến độ](PROGRESS.md).
