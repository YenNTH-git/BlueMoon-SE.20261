# BlueMoon Smart UI

> Nhật ký lịch sử của Smart UI Preview, dữ liệu mô phỏng nhiều tòa. Từ V22 giao diện chính chỉ dùng tòa A. Các thay đổi sau đó nằm ở [tiến độ](PROGRESS.md).

## UI-S8 · Kiểm thử tích hợp frontend

- Kiểm luồng liên vai trò, từ chối đăng ký, tòa phụ trách, giao dịch phí và góp, UUID gửi lại/phục hồi, in và CSV. Kiểm drawer, focus và tràn ngang trên năm chiều rộng. Mô phỏng tuần tự hóa thao tác ghi giữa các tab hỗ trợ Web Locks; phần cư trú preview giữ chế độ tra cứu và xuất dữ liệu mẫu khi được phép.
- File chính: `tests/smart_ui_preview.mjs`, cập nhật adapter/hồ sơ cư trú và Dashboard, cùng [Design System](DESIGN_SYSTEM.md), [yêu cầu API](SMART_UI_API_REQUIREMENTS.md), [báo cáo test](SMART_UI_TEST_REPORT.md) và [tiến độ](PROGRESS.md).
- Vite và Playwright đạt bản preview. Ảnh trước/sau và báo cáo tại `.local/smart-ui-preview/ui-s8/`. Chưa chạy nghiệm thu với API Smart thật.

## UI-S7 · Giao dịch, mã phiếu và in

- Mã PT/DG được cấp trong adapter mock cùng lúc ghi vào sổ thu. Một giao dịch dùng cùng mã trong kết quả thu, tìm kiếm, hồ sơ căn, Dashboard, CSV và bản in. Bản in mock có ghi chú “Dữ liệu mô phỏng”.
- File chính: `Transactions.jsx`, `MandatoryCollections.jsx`, `Reports.jsx`, `BillingPeriods.jsx`, `CsvDownload.jsx`, `history.js`, `csv.js`, adapter và smoke.
- Vite và Playwright đạt tìm theo mã, xuất CSV, mở hồ sơ từ chi tiết và in phiếu mẫu A4 một trang. Bằng chứng ở `.local/smart-ui-preview/ui-s7/`. Mã phiếu production tiếp tục do Backend hiện hành cấp.

## UI-S6 · Dashboard theo vai trò và tòa

- Dashboard ADMIN dùng chung dữ liệu với danh sách chờ duyệt, hiển thị tình hình từng tòa và căn cần rà soát. Dashboard CASHIER tách tổng công nợ trong phạm vi khỏi giao dịch cá nhân hôm nay. Người phụ trách một tòa đọc phạm vi ngay, người phụ trách nhiều tòa có bộ chọn dùng chung.
- File chính: `Overview.jsx`, `Layout.jsx`, `dashboard.js`, `TowerScope.jsx`, adapter, CSS và smoke.
- Build Vite và Chrome đạt ca số yêu cầu đổi 1 → 0, thu cá nhân cập nhật và chọn tòa B giữ khi chuyển màn. Ảnh ở `.local/smart-ui-preview/ui-s6/`. Số liệu theo tòa hiện được adapter mô phỏng.

## UI-S5 · Biểu phí, kỳ thu và ghi thu

- Preview dùng lại danh mục, giá theo phiên bản, khoản thu và biểu mẫu thanh toán BlueMoon. Kỳ mô phỏng có số căn áp dụng, bước rà soát và dialog chốt. Hành động thu toàn bộ điền số dư và vẫn qua xem lại/xác nhận ở cả hai chế độ.
- File chính: `billing.js`, `BillingPeriods.jsx`, `PaymentForm.jsx`, `FeeRates.jsx`, route, adapter, CSS và smoke.
- Build Vite và Playwright đạt xem biểu phí, tạo kỳ, xác nhận cảnh báo/chốt, thu một phần và thu đủ. Ảnh ở `.local/smart-ui-preview/ui-s5/`. Nghiệp vụ mô phỏng chưa xác nhận bằng Backend.

## UI-S4 · Hồ sơ căn hộ theo phạm vi

- Hồ sơ có trang riêng và deep link theo tab, tổng phí, hộ hiện hành, giao dịch và biến động. ADMIN xem quan hệ đã khai báo và mục chưa xác định; đổi chủ hộ gắn cờ rà soát. CASHIER xem dữ liệu tối thiểu phục vụ thu.
- File chính: `ApartmentProfile.jsx`, `housing.js`, `data.js`, `Apartments.jsx`, adapter, route và smoke.
- Vite và Chrome đạt ca nhiều thành viên, căn trống, công nợ và từ chối truy cập căn ngoài phạm vi. Ảnh ở `.local/smart-ui-preview/ui-s4/`. Quyền theo tòa và tập trường hồ sơ thật vẫn cần Backend.

## UI-S3 · Quản lý và phân công thủ quỹ

- Trong preview, danh sách hợp nhất có bộ lọc theo trạng thái và tìm tên. ADMIN duyệt khi có ít nhất một tòa, có thể từ chối kèm lý do, đổi phạm vi, khóa/mở, reset hoặc xóa mềm.
- File chính: `CashierManagement.jsx`, `cashiers.js`, adapter preview, route và smoke. Luồng P0.4 production tiếp tục dùng màn tài khoản hiện hành.
- Build Vite và Playwright đạt ca đăng ký → duyệt → nhận thông tin demo → đăng nhập. Ảnh ở `.local/smart-ui-preview/ui-s3/`. Cấp quyền và trạng thái thật cần Backend.

## UI-S2 · Đăng ký và tra cứu thủ quỹ

- Thêm đường dẫn đăng ký và tra cứu vào màn đăng nhập trong chế độ Smart UI Preview. Trạng thái chờ duyệt tra theo mã ngẫu nhiên, có kiểm tra trường, lỗi xung đột và thông báo kết quả.
- Adapter lưu dữ liệu mô phỏng theo trình duyệt. Vite dev mode riêng bỏ proxy API và build production bỏ toàn bộ module preview.
- File chính: `frontend/src/smart-preview/`, `frontend/src/main.jsx`, `frontend/src/api/client.js`, cấu hình Vite và `tests/smart_ui_preview.mjs`.
- Build production và Chrome Playwright đạt. Ảnh ở `.local/smart-ui-preview/ui-s2/`. Đăng ký, tra cứu riêng tư và cấp thông tin đăng nhập thật cần hợp đồng Backend.

## UI-S1 · Audit và điều hướng theo vai trò

Baseline là `ddc5990`, gồm UI.1–UI.8, bản tinh chỉnh nhận diện và dữ liệu demo đã có trên nhánh.

| Khu vực | Kết quả rà soát | Quyết định hoặc đầu việc |
| --- | --- | --- |
| Sidebar ADMIN | Tên cũ chưa thể hiện đầy đủ nội dung ở Nhân khẩu và Danh mục phí; hồ sơ và đổi mật khẩu chiếm hai mục. | Làm rõ tên theo tác vụ. “Tài khoản cá nhân” dẫn đến hồ sơ, nơi đã có nút đổi mật khẩu. Biến động đang mở từ mỗi nhân khẩu; giữ lối vào đó và đánh giá lối vào theo căn tại UI-S4. |
| Sidebar CASHIER | Đang dùng cùng cách nhóm với ADMIN, dù công việc chính là tra căn và ghi thu. | Đưa tra căn, khoản phải thu, đóng góp và giao dịch/phiếu vào cùng nhóm thu. Các mục chỉ dành cho ADMIN giữ nguyên kiểm tra route. |
| Dashboard | Nhận diện và thẻ phân hệ đang dùng tốt. Dashboard CASHIER chưa nhận phạm vi tòa hoặc tập số liệu cá nhân từ hợp đồng hiện hành. | Giữ giao diện và tất cả thẻ đang có; bổ sung dữ liệu đã xác nhận ở UI-S6. |
| Tài khoản | P0.4 có cấp và quản lý tài khoản trực tiếp; chưa có API đăng ký, phê duyệt hay phân công tòa. | Giữ đường dẫn quản lý hiện tại. UI-S2/S3 thiết kế các trạng thái và kiểm tra giới hạn API trước khi mở luồng thật. |
| Căn và công nợ | Hồ sơ căn, danh sách hộ, lịch sử cư trú, khoản thu và giao dịch đang có các lối vào riêng. | UI-S4 dùng một hồ sơ căn theo ngữ cảnh, giữ deep link cũ; đặt liên kết có định danh ổn định ở các màn liên quan. |
| Phí, kỳ và thanh toán | Có biểu phí phiên bản, nguồn cảnh báo kỳ, thanh toán một phần, xác nhận và phục hồi theo UUID. | UI-S5 rút ngắn điều hướng, ưu tiên tái dùng dữ liệu, giữ bước xác nhận và cơ chế bảo vệ ghi thu. |
| Giao dịch và in | UI đang dùng mã phiếu trả từ máy chủ và có mẫu A4 riêng. | UI-S7 cần mã ngắn từ Backend và ca kiểm cùng mã ở mọi lối vào, gồm dữ liệu lịch sử. |

### Phạm vi thay đổi

- `frontend/src/modules.js` khai báo nhãn và nhóm sidebar theo vai trò, dùng lại metadata phân hệ.
- `frontend/src/components/Layout.jsx` hiển thị điều hướng theo vai trò cho cả sidebar desktop và drawer; “Tài khoản cá nhân” vẫn đánh dấu vị trí khi mở đường dẫn đổi mật khẩu.
- Hợp đồng cần thống nhất được ghi trong [SMART_UI_API_REQUIREMENTS](SMART_UI_API_REQUIREMENTS.md), câu hỏi mở trong [DECISIONS](DECISIONS.md). Quy tắc bố cục và trạng thái được ghi trong [DESIGN_SYSTEM](DESIGN_SYSTEM.md). Nhật ký kiểm tra nằm trong [PROGRESS](PROGRESS.md).

Build Vite và smoke Playwright trên Chrome đạt với API giả lập. Có 19 ảnh và báo cáo tại `.local/smart-ui-preview/ui-s1/index.html`. Mốc này kiểm điều hướng, bàn phím, việc giữ route cũ và giao diện theo vai trò. Chưa có bằng chứng API thật cho đăng ký hay phạm vi tòa.

### Phạm vi các checkpoint sau UI-S1

| Mốc | Kết quả cần nghiệm thu | Dữ liệu cần chốt |
| --- | --- | --- |
| UI-S2 | Đăng ký, thông báo xác nhận, kiểm tra trạng thái riêng tư, tải/lỗi/xung đột. | Nhận yêu cầu, xác minh quyền tra cứu và cấp thông tin đăng nhập demo. |
| UI-S3 | Một màn quản lý thủ quỹ, duyệt/từ chối, phân công và tiếp tục các thao tác P0.4. | Danh mục tòa, API yêu cầu và phân công, phạm vi của phiên. |
| UI-S4 | Hồ sơ căn, thành viên, công nợ, giao dịch và biến động; điều hướng từ màn liên quan. | Projection theo vai trò, quan hệ, tìm kiếm và dữ liệu phân trang theo căn. |
| UI-S5 | Biểu phí rõ hiệu lực, trình tự kỳ thu, tra và thanh toán khoản nợ với bước xác nhận. | Số căn và danh mục áp dụng theo lần sinh, bộ lọc tòa và số dư khi ghi thu. |
| UI-S6 | Dashboard theo vai trò và phạm vi; số liệu cá nhân có nhãn riêng. | Chờ duyệt, bộ tổng theo tòa, chỉ số và giao dịch của người thu. |
| UI-S7 | Tìm theo mã, hiển thị mã nhất quán, kiểm bản in và giữ deep link. | Định dạng và quy tắc cấp mã ngắn, trả mã cũ và mã mới qua mọi nguồn. |
| UI-S8 | Tích hợp, test theo quyền, responsive, accessibility và hồi quy A4. | Hợp đồng bàn giao và backend chạy trên môi trường kiểm thử cô lập. |
