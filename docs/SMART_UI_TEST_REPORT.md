# Báo cáo kiểm thử Smart UI

> Báo cáo lịch sử cho Smart UI Preview với dữ liệu mô phỏng tòa A và B. Từ V22 hệ thống chỉ còn tòa A. Kết quả kiểm thử hiện hành nằm ở [tiến độ](PROGRESS.md).

## Mở preview

Đường dẫn local `http://127.0.0.1:15208/`. Nếu cần chạy lại, từ thư mục gốc dùng `npm.cmd --prefix frontend run smart-preview -- --configLoader runner`. Chế độ này dùng dữ liệu riêng theo trình duyệt, chung giữa các màn và giữa các lần đăng xuất/đăng nhập cùng origin. Để thử xuyên vai trò, giữ cùng trình duyệt và URL.

| Tài khoản mẫu | Vai trò | Phạm vi |
| --- | --- | --- |
| `smart-admin` | ADMIN | Toàn bộ |
| `smart-thuquy-a` | CASHIER | Tòa A |
| `smart-thuquy-ab` | CASHIER | Tòa A và B |

Mở mục **Tài khoản mẫu trong trình duyệt này** trên màn đăng nhập để đọc mật khẩu demo được tạo riêng. Tài khoản mới nhận thông tin đăng nhập tại **Tra cứu yêu cầu** bằng mã tra cứu sau khi được duyệt.

1. Từ Đăng nhập, chọn **Đăng ký thủ quỹ**, nhập thông tin thử, đề xuất Tòa A và lưu mã tra cứu. Trang tra cứu hiển thị **Chờ duyệt**.
2. Đăng nhập `smart-admin`, mở **Yêu cầu thủ quỹ chờ duyệt** ở Dashboard, mở yêu cầu, chọn **Phê duyệt**, đánh dấu **Tòa A** và xác nhận. Kiểm lại danh sách Hoạt động và số chờ duyệt.
3. Đăng xuất, tra cứu lại bằng mã, rồi đăng nhập bằng tài khoản vừa được cấp. Vào **Tra cứu căn hộ**, tìm `A-0101`, mở **Hồ sơ căn hộ** và **Khoản phí và công nợ**.
4. Đến màn thu phí. Chọn một khoản còn nợ, nhập số tiền hoặc chọn **Thu toàn bộ số còn lại**, xem lại và xác nhận. Mở **In phiếu thu**, tìm giao dịch theo mã PT và đối chiếu khoản ở hồ sơ/Dashboard.
5. Dùng `smart-thuquy-ab` để đổi sang Tòa B và thử căn `B-0301`. Trong **Thu đóng góp**, ghi một khoản mẫu và đối chiếu mã DG trong phiếu.

## Bằng chứng local

- `.local/smart-ui-preview/ui-s1/` lưu ảnh trước khi thêm Smart UI. `.local/smart-ui-preview/ui-s8/index.html` đối chiếu ảnh trước/sau ở 390, 768, 1024, 1440 và 1920 px. Thư mục UI-S8 có `results.json`, ảnh theo nghiệp vụ và PDF phiếu A4.
- `.local/smart-ui-preview/production-regression/` lưu kết quả hồi quy của bản build production chạy với các phản hồi API fixture của UI.8.
- Script preview `tests/smart_ui_preview.mjs` chạy với `SMART_CHECKPOINT=8`, `PLAYWRIGHT_MODULE` và `BROWSER_EXECUTABLE` theo môi trường kiểm thử. Biến `SMART_PREVIEW_OUT` chọn thư mục đầu ra.

Kết quả Chrome 158.0.8127.108 đạt các luồng frontend trong báo cáo. Preview không phát yêu cầu mạng tới `/api/v1`. Hồi quy production gồm 127 ảnh, không có lỗi JavaScript hay cuộn ngang toàn trang. Phiếu thu và thông báo kỳ nháp đều đạt một trang A4 trong bộ fixture. Kiểm tra bundle production không tìm thấy tài khoản, kho dữ liệu hay đường dẫn đăng ký giả lập.

## Phạm vi bằng chứng

| Chế độ | Phạm vi |
| --- | --- |
| Smart Preview | Đăng ký, tra trạng thái, duyệt hoặc từ chối, phân công, tập tòa, hồ sơ căn và quan hệ đọc được, biểu phí, kỳ, thu phí/góp, Dashboard, giao dịch, CSV và chứng từ. Dữ liệu thu, công nợ, giao dịch và phiếu dùng chung sổ. |
| Production dùng API hiện hành | Phiên, hồ sơ và mật khẩu, quản lý tài khoản P0.4, căn/hộ/nhân khẩu, công nợ và lịch sử, phí/kỳ/quỹ, thanh toán/phục hồi, giao dịch/phiếu, Dashboard và báo cáo/CSV. Hồi quy trình duyệt dùng fixture, còn kết nối production tiếp tục dùng API BRS thật qua client hiện tại. |
| Chờ tích hợp API mới | Đăng ký và xác minh kênh tra cứu, trạng thái/phê duyệt, danh mục và phân công tòa, quyền theo dữ liệu, hồ sơ tổng hợp, quan hệ nhân khẩu, tổng theo tòa và theo người thu, mã phiếu ngắn chính thức. |

Trong preview, phần nhân khẩu và lịch sử biến động là chế độ tra cứu. Các thao tác tạo/sửa/xóa nhân khẩu, xác minh và ghi biến động vẫn thuộc màn API BRS. Kịch bản test không gọi Backend mới, MySQL hay Flyway. [Yêu cầu bàn giao API](SMART_UI_API_REQUIREMENTS.md)
