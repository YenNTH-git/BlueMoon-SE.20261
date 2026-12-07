# UI.1 · Audit giao diện BlueMoon

Baseline `feat/ui-redesign` tại `c57a81e`, working tree sạch trước khi bắt đầu. Phạm vi gồm toàn bộ route React của ADMIN, CASHIER và màn khách, đọc mã nguồn cho luồng phụ, cùng kiểm tra trình duyệt các trạng thái đại diện.

## Cách kiểm tra và bằng chứng

- Vite 6.4.6 build frontend gốc, 1.614 module, vào thư mục bỏ qua bởi Git. Phục vụ SPA qua loopback. Playwright 1.65.2 khởi chạy Edge 158.0.4370.45 headless với trình duyệt hệ thống.
- Viewport desktop 1440 × 900, laptop 1280 × 800, tablet 820 × 1180 và mobile 390 × 844. Mỗi viewport có 12 màn ADMIN, 7 màn CASHIER và 3 ca khách gồm đăng nhập, vào route bảo vệ và 404. Thêm 10 ảnh trạng thái mobile, tổng 98 PNG, cùng hai PDF A4 mẫu. Ảnh, PDF và báo cáo JSON trong `.local/ui-preview/baseline/` dùng dữ liệu giả lập, lưu local.
- Chặn yêu cầu ngoài origin local và mọi method API ngoài GET ở lớp Playwright. Mọi phản hồi API lấy từ fixture. Có 0 yêu cầu ghi được thử, 0 endpoint chưa được fixture xử lý và 0 lỗi JavaScript từ trang. Không kết nối Backend hay DB.
- 0 ảnh có cuộn ngang toàn trang. 20/32 ảnh mobile có ít nhất một bảng cuộn trong vùng nội dung. Enter mở menu, Escape đóng menu. Focus sau khi mở vẫn ở nút “Đóng menu”. CASHIER truy cập trực tiếp bốn route ADMIN nhận cảnh báo, route tài khoản chuyển tới Hồ sơ.
- Mở bước nhập và xem lại thu, phiếu thu, phục hồi có UUID mẫu, thông báo hộ bản nháp, tab Hộ gia đình, đơn giá và các tab báo cáo. Khách vào Tổng quan được chuyển tới Đăng nhập ở cả bốn viewport. Edge xuất thông báo nháp 1 trang và phiếu thu 2 trang, cùng khổ A4. Chưa đánh giá đa trình duyệt, thiết bị thật, dữ liệu lớn, đăng nhập/ghi thật, lỗi mạng sau commit, phân quyền tại API, xuất CSV thực tế hoặc nghiệm thu print với chứng từ nhiều trang. Kết luận về nghiệp vụ ghi trong bảng dựa trên mã và [hợp đồng API](API.md).

## Route, chức năng và bất biến

API dưới đây dùng tiền tố `/api/v1`. Cột “Giữ khi redesign” là các thao tác quan trọng cần chạy lại.

| Route / vai trò | Component và chức năng | API đang dùng | Giữ khi redesign |
| --- | --- | --- | --- |
| `/dang-nhap` · khách | `Login`, xác thực và phản hồi lỗi | `GET /auth/csrf`, `POST /auth/login` | Lỗi chung, redirect theo phiên, khả năng dán và nhập bằng bàn phím. |
| Mọi route | `App`, `Layout`, `modules`, `PendingPaymentPanel`; phiên, điều hướng, đăng xuất, cảnh báo và 404 | `GET /me`, `GET /auth/csrf`, `POST /auth/logout`; API phục hồi bên dưới | Gating theo phiên/vai trò, URL, history, route 404, cảnh báo phục hồi trên mỗi trang. |
| `/` · cả hai | `Overview`, `FinancialSummary`, `PaymentTable`; ADMIN có kỳ, cư trú, KPI phí và giao dịch gần đây; CASHIER có KPI ngày, dư nợ và điều hướng tác vụ | `GET /dashboard[?month]`, `GET /health` | Phạm vi và định nghĩa chỉ số từng vai trò, liên kết giao dịch, nút kiểm tra trạng thái hệ thống. |
| `/can-ho` · cả hai | `Apartments`, `Management`, `Field`; lọc, phân trang, chi tiết, ADMIN thêm/sửa | `GET /apartments[/{id}]`, `POST /apartments`, `PATCH /apartments/{id}` | Phạm vi trường theo DTO, xem hộ ở ADMIN, CASHIER chỉ đọc, trạng thái căn giữ nguyên. |
| `/nhan-khau` · ADMIN | `Households`, `ResidentList`, `ResidencyTimeline`, `HouseholdList`, `HouseholdMembers`, `ResidentExport`; hồ sơ, xác minh, xóa mềm, biến động, đổi tên/chủ hộ, xuất | `GET /apartments/options`, `GET/POST /residents`, `GET/PATCH/DELETE /residents/{id}`, `POST /residents/{id}/verify`, `GET/POST /residents/{id}/residency-events`, `GET /residents/export`, `GET /households[/{id}]`, `PATCH /households/{id}` và `/{id}/head` | Hộ hiện hành/lịch sử, ngày hiệu lực, liên kết `tab`, `apartmentCode`, `householdId`, giới hạn trường xuất. |
| `/danh-muc-phi` · ADMIN | `FeeTypes`, `FeeRates`, `RecentRates`; tra cứu, cấu hình loại và phiên bản đơn giá theo tháng | `GET/POST /fee-types`, `GET/PATCH /fee-types/{id}`, `GET/POST /fee-types/{id}/rates` | Tính chất, công thức AREA/FLAT, ngày hiệu lực, khóa theo trạng thái, giá theo lịch sử. |
| `/ky-thu` · ADMIN | `BillingPeriods`, `BillingNotice`; lập kỳ, phát sinh bổ sung/chốt, xem khoản, bỏ qua, thông báo/CSV/in | `GET/POST /billing-periods`, `GET /billing-periods/{id}`, `POST .../regenerate`, `POST .../finalize`, `GET .../charges`, `.../issues`, `.../notices[/{householdId}]`, `.../notices/export` | Revision, rà soát cảnh báo, chốt sau xác nhận, bản nháp so với chính thức, số tiền theo từng hộ và khoản. |
| `/khoan-phai-thu` · cả hai | `MandatoryCollections`, `ChargeHistory`, `PaymentForm`, `PaymentResult`; lọc công nợ, xem lịch sử; CASHIER ghi thu | `GET /charges[/{id}]`, `GET /charges/fee-options`, `GET/POST /charges/{id}/payments` | Deep link căn/kỳ/hộ/loại phí/trạng thái/khoản, dư nợ hộ cũ, xem lại trước ghi, giao dịch thành công mới có phiếu. |
| `/giao-dich` · cả hai | `Transactions`, `Detail`, `Receipt`, `Pagination`; tra cứu, đối soát, CSV, CASHIER xem/in phiếu | `GET /transactions[/{id}]`, `GET /transactions/export`, `GET /transactions/{id}/receipt` | Tham số `transaction` và `receipt`, đối chiếu lịch sử, bản lưu đã đảo, lọc và xuất cùng tiêu chí. |
| `/dong-gop` · cả hai | `Campaigns`, `ContributionForm`, `PaymentForm`; ADMIN tạo/đóng quỹ, CASHIER tra căn/hộ và ghi góp | `GET/POST /campaigns`, `POST /campaigns/{id}/close`, `GET /campaigns/{id}/payments`, `GET /contribution-household`, `POST /payments` | Chỉ ghi góp khi đủ điều kiện, xác nhận đóng quỹ, giữ ngày/khoản thực nhận/lịch sử, tách khỏi công nợ bắt buộc. |
| Trong shell CASHIER | `PaymentRecovery` giữ mã chờ theo tài khoản, tra cứu, kết thúc mã chưa ghi hoặc xem phiếu gốc | `GET /me`, `GET /payments/operations/{key}`, `POST /payments/operations/{key}/close`, API ghi thu như trên | UUID idempotency, xác định tài khoản, trạng thái sau đứt mạng/hết phiên, khóa thao tác đồng thời, tránh báo thành công sớm. |
| `/bao-cao` · ADMIN | `Reports`, `FeeSummary`, `ResidencySummary`, `Pagination`; tab Thu phí/Quyên góp/Cư trú, lọc và CSV | `GET /reports/fees`, `/reports/campaigns`, `/reports/residency`, `/reports/export`, `/charges/fee-options` | Số liệu khớp khoản và kỳ, phạm vi export, báo cáo dẫn sang lọc khoản phải thu, phân trang. |
| `/ho-so` · cả hai | `AccountProfile`, `Field`; xem hồ sơ, sửa tên hiển thị/liên hệ | `GET /me`, `PATCH /me` | Chỉ trường được sửa, phản hồi lỗi theo trường, cập nhật tên trên header, phiên giữ theo hành vi hiện có. |
| `/doi-mat-khau` · cả hai | `AccountPassword`, `Field`; hiện/ẩn, xác nhận và trở lại đăng nhập | `POST /me/password` | Xác nhận, chính sách byte UTF-8, autocomplete và quản lý phiên. |
| `/tai-khoan` · ADMIN | `Accounts`, `Management`, `Field`; cấp, sửa, xem, khóa/mở, xóa mềm, đặt lại mật khẩu | `GET/POST /accounts`, `GET/PATCH/DELETE /accounts/{id}`, `POST /accounts/{id}/password` | Chính sách trạng thái và phiên, xác nhận thao tác nhạy cảm, giữ audit và lỗi API. |

Tất cả luồng ghi dùng `sessionAction` với CSRF theo mã hiện tại. `useApiData` và `Management` hủy fetch khi ngữ cảnh đổi. Bảng trên không trao thêm quyền. Đối chiếu quyền và BRS hiện hành trong [DECISIONS](DECISIONS.md) và [BRS GAPS](BRS_GAPS.md).

## Phát hiện theo ưu tiên

| Mức | Phát hiện và bằng chứng | Hướng xử lý |
| --- | --- | --- |
| P1 | Menu mobile dùng backdrop và Escape nhưng focus vẫn ở trigger sau Enter. Kiểm tra mã cho thấy vùng nền chưa được đánh dấu inert và thiếu liên kết bỏ qua điều hướng. | UI.2 đưa focus vào menu khi mở, trả focus khi đóng, thêm skip link; kiểm bằng Tab/Shift+Tab/Escape. |
| P1 | Mobile: 20 ảnh có bảng cuộn bên trong. Khoản phải thu và Giao dịch buộc cuộn tới tiền/dư/thao tác, mã căn và tháng bị tách, wrapper thiếu tên và chỉ dẫn. | UI.2 tạo mẫu bảng cuộn; UI.5 ưu tiên căn, dư và hành động dễ truy cập, giữ detail và mọi trường. |
| P1 | Form thu chèn sau bảng. Ảnh mobile cho thấy bước xem lại nằm dưới vùng cuộn, phần tóm tắt, trạng thái và nút quá sát nhau. CSS/mã chưa chủ động đưa focus vào bước mới. | UI.5 đặt phần xem lại vào ngữ cảnh rõ ràng; giữ xác nhận riêng, trạng thái chưa gửi/chưa rõ và recovery ngay trong tầm thao tác. |
| P1 | Lỗi field có `aria-invalid` và thông báo nhưng chưa liên kết mô tả với control trong `Management.Field`. Dùng nhiều `window.confirm`, cần giữ xác nhận và focus mặc định an toàn nếu thay UI. | UI.2 chuẩn hóa form/focus; UI.3–UI.7 kiểm tìm lỗi và xác nhận theo luồng thật. |
| P2 | Tổng quan desktop có hero khoảng 240 px, hệ thống và các tile lặp menu. Hai nhóm KPI cùng kiểu và cùng trọng lượng. KPI tài chính khó tìm hơn, cột số giao dịch căn trái. | UI.3 đưa KPI và tác vụ theo vai trò lên đầu, thu gọn health, dùng nhãn kỳ rõ và căn số. |
| P2 | Nhiều hex, bán kính, padding và cỡ chữ rải trong CSS. Header, trang, filter, KPI và phân trang dùng các khoảng cách khác nhau. Tablet 820 px vẫn giữ sidebar 242 px theo CSS. | UI.2 đưa về token, dùng drawer dưới 1024 px và dùng một mẫu page header, toolbar, pagination. |
| P2 | Hồ sơ/kỳ/đơn giá dùng phản hồi và trạng thái rỗng theo nhiều mẫu. Bảng giao dịch, báo cáo và các panel lồng làm khó quét nội dung. Native month picker hiển thị “December 2026” trong ảnh baseline dù tài liệu HTML có `lang=vi`. | Chuẩn hóa trạng thái tại chỗ và tiêu đề. Kiểm tra ngày/tháng trên Edge/Chrome theo ngôn ngữ máy và giữ control hợp lệ. |
| P2 | Phiếu thu mẫu ngắn xuất 2 trang khi mở đồng thời chi tiết giao dịch, thông báo nháp xuất 1 trang. CSS nhánh phiếu ẩn phần còn lại bằng visibility nên phần ẩn vẫn có thể chiếm chỗ phân trang. | UI.7 cô lập luồng in của chứng từ và kiểm tra số trang, nội dung, trang trắng và ngắt trang. |
| P3 | Mã CSS dùng outline focus toàn cục, native control và progress có nhãn số. Chưa có quy tắc reduced motion, cặp màu hover/disabled chưa đo đầy đủ; nút mở menu đo 38 × 42 px. | Duy trì bàn phím native, đo tương phản theo token, chuẩn hóa mục tiêu chạm 44 px với control chính trên mobile. |

## Nghiên cứu hướng thiết kế

| Phương án | Điểm mạnh trong BlueMoon | Nhược điểm / điều kiện |
| --- | --- | --- |
| A · Modern Minimal SaaS | Sidebar sáng và chữ dễ đọc, mỗi vùng tập trung một tác vụ. Tốt cho đăng nhập, hồ sơ, màn ít dữ liệu và người dùng ít thao tác. | Khoảng cách rộng và bề mặt ít phân tầng có thể tăng số lần cuộn bảng cư trú, giao dịch và quy trình kỳ thu. |
| B · Enterprise Management | Sidebar navy, vùng làm việc sáng, toolbar rõ và bảng mật độ vừa. Phù hợp tác vụ lặp lại, nhiều vai trò, lọc và đối chiếu giữa hộ/căn/kỳ. | Cần ưu tiên trường và hành động trên mobile. Mật độ cao phải được kiểm bằng dữ liệu dài, zoom và thiết bị cảm ứng. |
| C · Premium Fintech | Làm rõ phạm vi kỳ, tổng tiền, dư nợ và mức thu; số căn hàng, có tín hiệu tài chính rõ. Hợp Tổng quan, công nợ, báo cáo và chứng từ. | Tương phản màu đậm diện rộng có thể khiến cư trú và tài khoản trông như màn báo cáo. Đồ thị chỉ dùng khi dữ liệu hiện có trả lời được câu hỏi nghiệp vụ. |

Chọn B làm cấu trúc chủ đạo. A đóng góp khoảng thở và bề mặt gọn. C đóng góp cách trình bày KPI, căn số và nhấn trạng thái giao dịch. Dùng cùng một bộ dữ liệu giả lập và cấu trúc để so sánh ba phương án trong `.local/ui-preview/index.html`. [Design System](DESIGN_SYSTEM.md) · [Kế hoạch](UI_IMPLEMENTATION_PLAN.md)

Prototype cho xem ba phương án, lọc bảng theo trạng thái và điều hướng tới các vùng dữ liệu trên cùng trang. Edge đã kiểm 15 tổ hợp phương án và viewport từ 320 đến 1440 px; thao tác lọc bằng bàn phím thực hiện được và không có cuộn ngang toàn trang. Sáu ảnh xem trước ở desktop và mobile lưu cùng thư mục.
