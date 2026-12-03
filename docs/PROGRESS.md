# Tiến độ BlueMoon

## Sprint 2 · Đợt góp và biến động cư trú

- Nhánh `sprint2/campaigns` có màn hình và API mở, xem và đóng đợt góp. Quản trị viên chỉ dùng loại tự nguyện đang áp dụng, thủ quỹ đọc danh sách. Đóng lặp giữ nguyên trạng thái và không ghi trùng audit.
- US07 đã kiểm thử ghi lịch sử, trạng thái hiệu lực, hết hạn đợt tạm thời, từ chối ngày đảo ngược hoặc chồng lấn và kiểm soát quyền. Quy tắc tạm là ngày bắt đầu đến hôm nay, ghi theo thứ tự, đợt tạm có ngày kết thúc.
- Build backend/frontend và smoke test trên MySQL 26.10 cô lập cổng 33306 đạt. SQL xác nhận audit, trạng thái cư trú đã lưu và không có phí tự nguyện trong bảng khoản phải thu.
- US12 hiện có thiết lập đợt. Ghi nhận tiền góp và nghiệm thu công nợ đầy đủ cùng sổ thu ở Sprint 3. US20 tiếp tục ở Sprint 3. TS04 có audit biểu phí, kỳ, đợt góp và cư trú, còn hủy giao dịch ở mốc sau.


## Sprint 2 · Kiểm tra tích hợp trước review

- Hai nhánh hợp nhất thử bằng merge tree sạch. Clean package Java và build React của bản tích hợp đạt. Flyway V1–V5 chạy trên schema MySQL thử nghiệm mới tại cổng 33306, các file migration giữ nguyên.
- Qua Vite proxy, cả bộ smoke Sprint 2 và hồi quy bốn module Sprint 1 đều đạt. Edge chạy đăng nhập, mở thông báo kỳ đã chốt, tạo/đóng đợt và xem lịch sử cùng trạng thái cư trú.
- PR #1 và #2 hướng về main, đang ở dạng nháp để nhóm review, xác nhận quy tắc nghiệp vụ và đóng góp thực tế. Main vẫn ở a51028d.

## 01/12/2026 · Sprint 0

| Hạng mục | Trạng thái |
| --- | --- |
| Kiểm kê | Có docs gốc, template, Microsoft và Git chưa có commit. MySQL2610 ở trạng thái Running khi kiểm tra |
| Nguồn | Trích xuất lớp văn bản của 3 PDF (3, 3 và 117 trang) và tất cả ô có dữ liệu của 7 sheet. Các ảnh và hình minh họa nhúng PDF chưa được rà soát đầy đủ |
| Template | Đọc tĩnh cấu trúc, cấu hình phụ thuộc, frontend routes/API và các lớp nghiệp vụ backend liên quan |
| Hồ sơ | 9 file Markdown, thiết kế và kế hoạch chờ nhóm duyệt |
| Sprint 1–4 | Chưa triển khai. Chưa có schema, API hay giao diện chạy được của BlueMoon |
| Runtime | Chưa chạy template hoặc ứng dụng. Chưa xác minh phiên bản MySQL qua SQL |

Theo dõi [yêu cầu](REQUIREMENTS.md), [kiến trúc](ARCHITECTURE.md) và [quyết định](DECISIONS.md). Khi chạy Sprint, ghi ngày, story/AC, trạng thái, bằng chứng test hoặc lý do còn mở.

## 01/12/2026 · Nền tảng Sprint 1

| Hạng mục | Kết quả |
| --- | --- |
| Rà soát hình PDF | Xem trực tiếp trang 42, 44, 46, 50, 57, 63, 74–76 và 98 của Tài liệu bài tập. Dùng bố cục đầu–trái–thân và các luồng tách thu bắt buộc/đóng góp để đối chiếu. Kiểu tiền và bảng hóa đơn mẫu chỉ là tham chiếu, schema theo DATABASE.md |
| Backend | Java 17.0.12, Spring Boot 3.4.3, Maven Wrapper 3.9.9. Clean package thành công sau khi dừng tiến trình cũ đang khóa JAR trên Windows |
| Frontend | Cài được dependency, npm ls hợp lệ, Vite build thành công. Route tổng quan và căn hộ trả trang SPA. Edge headless render giao diện và trạng thái API/MySQL đã kết nối |
| API và phiên | Health 200 trực tiếp và qua proxy. Chưa đăng nhập trả 401 với /me. Ghi thiếu CSRF trả 403, dữ liệu rỗng trả 400, mật khẩu sai trả 401, đăng nhập đúng trả ROLE_ADMIN. Token cũ bị từ chối sau đăng nhập. Đăng xuất trả 204, /me sau đó trả 401 |
| MySQL và Flyway | Instance MySQL 26.10.0 cô lập trên 127.0.0.1:33306. Runtime dùng tài khoản DML, Flyway dùng tài khoản migration riêng. V1–V3 đều thành công, tổng 14 bảng gồm lịch sử Flyway. Khởi động lại xác thực 3 migration và không chạy lại. Mật khẩu quản trị mẫu lưu dạng BCrypt |
| MySQL2610 | Service chạy và lắng nghe TCP 3306. MySQL trả 1045 khi thử tài khoản ứng dụng không có mật khẩu. Chưa cấp quyền hoặc chạy migration trên service này |
| Git | Đã xác minh ignore tài liệu gốc, template, Microsoft, thư mục nội bộ, cache, build và tệp bí mật. |

Đăng nhập và kiểm tra phiên là nền cho US01/TS01. US24 mới có khung quyền kỹ thuật, các quyền nghiệp vụ chưa được nghiệm thu. US02, US03, US05, US06 và US10 vẫn còn trong Sprint 1. Các module thu phí, cư trú, báo cáo và quản trị tài khoản đang ở trạng thái điều hướng. Kiểm thử ở trên là smoke test thực tế, Maven hiện chưa có bộ test tự động.

## 01/12/2026 · Xác nhận môi trường local

- Nhóm xác nhận MySQL2610 cổng `3306`, Flyway và backend cổng `8080` đã khởi động thành công. Kiểm tra trực tiếp service MySQL2610 đang chạy và tiến trình nghe cổng 8080 có kết nối TCP tới MySQL cổng 3306. Health API trả HTTP 200 với `{"status":"UP","database":"UP"}`.
- Việc chạy Flyway trên cổng `3306` được ghi theo xác nhận của nhóm. Bằng chứng kiểm thử trước đó về từng migration V1–V3 vẫn thuộc instance kiểm thử cổng `33306`. Backend hiện tại được giữ chạy trong suốt lượt kiểm tra.

## 01/12/2026 · Sprint 1, tài khoản

- US02-AC01/02 và US03-AC01/02 đã qua smoke test REST với MySQL 26.10 trên cổng 33306. V4 thêm auth_revision để hủy phiên khi đổi mật khẩu, vai trò hoặc trạng thái. SQL xác nhận tài khoản có người cấp, mật khẩu BCrypt và migration thành công.
- API kiểm tra dữ liệu, chặn trùng, từ chối thủ quỹ truy cập quản trị, chặn thay đổi quyền của chính mình và vô hiệu phiên cũ. Edge headless đã thử chuyển hướng, đăng nhập và tạo tài khoản qua giao diện.
- Tạm dùng chính sách mật khẩu như lúc khởi tạo quản trị và trạng thái ACTIVE khi cấp tài khoản. Giữ nguyên trạng thái duyệt nghiệp vụ trong Backlog. US24 chưa nghiệm thu AC cấu hình đơn giá (Sprint 2).

## Sprint 1 · Căn hộ

- US05-AC01/02 đã qua smoke test REST với MySQL 33306. Kiểm tra tạo căn và hộ trong cùng giao dịch, trùng mã, diện tích không hợp lệ, bộ lọc, chi tiết, cập nhật trạng thái và lưu dữ liệu qua truy vấn SQL.
- Edge đã thử tạo căn kèm hộ, lọc, xem chi tiết và cập nhật. Thủ quỹ chỉ nhận mã và ID căn. Bộ lọc phục vụ danh sách Sprint 1, chưa nghiệm thu tìm kiếm mở rộng US09.

## Sprint 1 · Hộ gia đình và nhân khẩu

- US06 đã qua kiểm thử API cho trường tối thiểu fullName, liên kết đúng hộ/căn, trả lỗi theo trường thiếu và chặn truy cập thủ quỹ. Việc chốt bộ trường chính thức vẫn chờ nhóm duyệt.
- V5 bảo đảm ở MySQL rằng chủ hộ thuộc đúng hộ. Smoke test kiểm tra tạo hộ, hộ trùng, sửa tên, lọc, chặn truy cập chéo, chỉ định chủ hộ. Edge đã thực hiện chọn hộ, thêm, chỉ định chủ hộ và sửa nhân khẩu. SQL xác nhận liên kết đã lưu.
- Chưa triển khai biến động cư trú, lịch sử chuyển hộ, xuất hồ sơ hoặc tra cứu mở rộng ngoài các bộ lọc phục vụ màn hình Sprint 1.

## Sprint 1 · Danh mục phí

- US10-AC01 đã qua kiểm thử tạo và phân loại khoản phí. Đã kiểm tra mã trùng, dữ liệu không hợp lệ, lọc, sửa tên, ngừng áp dụng và từ chối thao tác của thủ quỹ.
- US10-AC02: trên MySQL cô lập đã kiểm thử loại phí có khoản thu thuộc kỳ FINALIZED. API từ chối xóa và đổi tính chất, cho ngừng áp dụng, SQL xác nhận kỳ và số tiền 55.000 VNĐ giữ nguyên. Quy tắc dùng trạng thái khi sinh kỳ mới còn chờ Sprint 2 và nhóm duyệt.
- Clean package backend, build frontend, smoke test HTTP cả bốn module và thao tác Edge đều đạt. Flyway V1–V5 thành công trên MySQL 33306. Backend hiện có cổng 8080 và MySQL cổng 3306 chỉ kiểm tra đọc.

## Sprint 2 · Biểu phí và kỳ thu

- Đã triển khai US11, US13 và thông báo xem/in của US14 trên nhánh `sprint2/billing-periods`. Kiểm thử REST và MySQL 26.10 cô lập cổng 33306 xác nhận quyền, trùng đơn giá/tháng, rollback khi thiếu giá, làm tròn, revision cũ, giữ nguyên số tiền kỳ chốt và chặn thông báo khi kỳ còn nháp. Build backend và frontend đạt.
- US24 đã kiểm tra thủ quỹ bị từ chối cấu hình và quản trị viên thêm đơn giá có audit. TS04 có nhật ký biểu phí và kỳ thu. Kiểm tra nhật ký khi đảo giao dịch thuộc mốc sau.
- Chính sách thử nghiệm chờ nhóm duyệt: lấy căn đang hoạt động có hộ hiệu lực ngày đầu tháng, bỏ qua căn trống, làm tròn HALF_UP đến đồng, hạn nộp từ đầu kỳ. Đơn giá do quản trị nhập. Thông báo chỉ xem và in.
