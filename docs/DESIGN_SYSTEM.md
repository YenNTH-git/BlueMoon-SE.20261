# BlueMoon Design System

Chủ dự án đã duyệt hệ thống **Enterprise Management** với bề mặt và điều hướng gọn của Minimal SaaS, cùng quy tắc trình bày số liệu và đối soát của Fintech. Tài liệu này là nguồn token và đặc tả cho UI.2–UI.8 và Smart UI.

## Quy ước Smart UI

- Sidebar desktop và drawer mobile dùng cùng điều hướng theo vai trò. ADMIN có nhóm cư trú, thu phí và hệ thống. CASHIER đặt tra căn cùng các thao tác thu. USER (chủ hộ) có Căn hộ, Hộ gia đình, Khoản phải đóng, Giao dịch, Đóng góp, Phản ánh và Tài khoản cá nhân. “Tài khoản cá nhân” mở hồ sơ; các chức năng bảo mật nằm trong ngữ cảnh tài khoản và giữ đường dẫn hiện hành.
- Logo BlueMoon dùng hình tòa nhà trong vầng trăng xanh vàng ở màn đăng nhập, thanh bên và biểu tượng tab. Giao diện dùng tông navy, thẻ phân hệ, kiểu chữ, token và quy tắc in A4 đã duyệt. Các trang nghiệp vụ dùng lại panel, bảng cuộn có tên, thông báo trạng thái và dialog hiện hành.
- Màn đăng nhập dùng ảnh nền chung cư phủ khung nhìn, thẻ biểu mẫu ở giữa và logo nền trong suốt. Nút biểu tượng mắt bật hoặc tắt hiển thị mật khẩu. Mục “Quên mật khẩu?” hướng dẫn liên hệ Ban quản trị.
- Banner Tổng quan của Admin và Thủ quỹ dùng ảnh nền hành tinh. Trên màn hình hẹp, lớp phủ navy giúp giữ độ tương phản cho phần chữ.
- Phạm vi tòa dùng cùng một mẫu bộ lọc trên các danh sách sau khi Backend cung cấp quyền. Một tòa hiển thị bằng văn bản; nhiều tòa dùng bộ chọn có nhãn. Từ V22 hệ thống chỉ còn tòa A, nên giao diện chính hiển thị Tòa A bằng văn bản. Bộ chọn nhiều tòa chỉ còn trong Smart UI Preview. Tên và phạm vi số tổng hiển thị gần dữ liệu.
- Hồ sơ căn ưu tiên thông tin nhận diện, cư trú và số dư ở đầu. Các mục chi tiết có trạng thái tải, rỗng và lỗi riêng; giữ ngữ cảnh căn và tab khi mở lại đường dẫn. Đổi tab bằng bàn phím, hiển thị focus rõ và chuyển focus về đích khi đổi route.
- Dialog cho duyệt, từ chối, đổi phân công và chốt kỳ trình bày hành động, đối tượng và hệ quả. Trạng thái thành công dựa trên phản hồi máy chủ. Dữ liệu preview có nhãn mô phỏng và nằm ngoài production.
- Smart UI Preview đặt nhãn mô phỏng trên mỗi màn và trên bản in/CSV mẫu. Bộ chọn tòa dùng cùng vị trí trên các màn nghiệp vụ. Dashboard thủ quỹ tách tổng công nợ theo phạm vi khỏi số thu do chính tài khoản ghi nhận trong ngày.

## Token gốc

| Nhóm | Giá trị |
| --- | --- |
| Trung tính | white `#FFFFFF`, slate-25 `#F8FAFC`, slate-50 `#F2F5F9`, slate-200 `#DCE4EE`, slate-500 `#64748B`, slate-600 `#475569`, slate-900 `#17263B` |
| BlueMoon | navy-950 `#102244`, navy-800 `#1C3964`, sky-200 `#BFDBFE`, blue-50 `#EFF6FF`, blue-500 `#3B82F6`, blue-700 `#1D4ED8`, blue-800 `#1E40AF` |
| Trạng thái | success `#166534` / `#DCFCE7`, warning `#854D0E` / `#FEF3C7`, danger `#991B1B` / `#FEE2E2`, info `#1E40AF` / `#DBEAFE` |
| Khoảng cách | 0, 4, 8, 12, 16, 20, 24, 32, 40, 48 px. Dùng `rem` cho chữ và khoảng cách theo chữ. |
| Cỡ chữ / chiều dòng | 12/18 metadata, 14/20 bảng và nhãn, 16/24 nội dung/form, 20/28 tiêu đề khối, 28/36 tiêu đề trang, 28–32/36–40 chỉ số. Trọng lượng 400, 500, 600, 700. |
| Radius | 4 px badge/chi tiết, 6 px control, 8 px panel, 12 px lớp phủ. Viền thông thường 1 px, focus 2 px và offset 2 px. |
| Shadow | `0 1px 2px #10224412` cho bề mặt nổi nhẹ, `0 12px 32px #10224426` cho lớp phủ. |
| Motion | 120 ms cho trạng thái control, 180 ms cho lớp phủ, `cubic-bezier(.2,0,0,1)`. |

Typography ưu tiên `"Segoe UI", system-ui, Arial, sans-serif`. Giữ bộ font hệ thống cho UI.2 để hỗ trợ tiếng Việt và dùng được offline. Kiểm tra các chuỗi “Đã thanh toán”, “Thông báo thu theo hộ”, tên dài có dấu và ký hiệu ₫ ở 100%, 200% zoom và PDF.

## Token ngữ nghĩa và thành phần

| Token ngữ nghĩa | Giá trị | Token thành phần dùng lại |
| --- | --- | --- |
| `--surface-app`, `--surface-panel`, `--surface-subtle` | slate-50, white, slate-25 | `--workspace-bg`, `--header-bg`, `--table-head-bg` |
| `--text-primary`, `--text-secondary`, `--text-inverse` | slate-900, slate-600, white | `--metric-value`, `--field-hint`, `--sidebar-active-text` |
| `--border-subtle`, `--border-control` | slate-200, slate-500 | `--table-divider`, `--input-border` |
| `--action-primary`, `--action-primary-hover`, `--action-on-primary` | blue-700, blue-800, white | `--button-primary-bg`, `--button-primary-hover`, `--button-primary-text` |
| `--focus-ring`, `--focus-ring-inverse` | blue-700, sky-200 | `--control-focus`, `--sidebar-focus`. Dùng khoảng hở để tách viền khỏi nút nền xanh. |
| `--nav-bg`, `--nav-active-bg`, `--nav-text` | navy-950, navy-800, sky-200 | `--sidebar-bg`, `--sidebar-active-bg`, `--sidebar-text` |
| `--status-{success,warning,danger,info}-{fg,bg}` | cặp màu trạng thái | `--badge-*-fg/bg`, `--alert-*-fg/bg`. Disabled dùng slate-50/slate-600 và thuộc tính `disabled` thật. |
| `--control-height`, `--tap-size`, `--row-height` | 40 px desktop, 44 px chạm, hàng tối thiểu 44 px | `--button-height`, `--input-height`, `--table-row-min` |
| `--radius-control`, `--radius-panel`, `--radius-overlay` | 6, 8, 12 px | `--button-radius`, `--table-radius`, `--drawer-radius` |
| `--elevation-panel`, `--elevation-overlay` | hai shadow gốc | `--header-shadow`, `--popover-shadow` |

Token primitive đặt ở một tệp CSS khi UI.2 bắt đầu. CSS của thành phần dùng token ngữ nghĩa hoặc token thành phần. Nếu thay giá trị, đo lại tương phản trên các cặp được dùng.

## Bố cục và điều hướng

| Viewport | Hệ lưới và bố cục |
| --- | --- |
| ≥ 1200 px | 12 cột nội dung, gap 20–24 px, gutter 24–32 px, sidebar 232 px, header 64 px. Giới hạn vùng đọc 1440 px. |
| 1024–1199 px | 12 cột, gutter 24 px, sidebar 216 px, bộ lọc tự xuống dòng. |
| 768–1023 px | 8 cột, gutter 20 px, sidebar dạng drawer, header 56 px. Biểu mẫu một hoặc hai cột theo chiều rộng phần nội dung. |
| 320–767 px | 4 cột, gutter 16 px, header 56 px, form một cột, bảng cuộn trong vùng có tên. Ở 320 px, xếp KPI một cột nếu số tiền dài. |

Sidebar nhóm **Cư trú**, **Thu phí và đóng góp**, **Hệ thống**. Giữ route đang mở bằng nền, chữ và `aria-current`. Header chứa tên trang, nút menu khi thu gọn, tên tài khoản và hành động tài khoản theo quyền. Dành chỗ cho cảnh báo phục hồi ngay đầu vùng nội dung và tránh để header che focus hoặc thông báo lỗi.

## Thành phần và trạng thái

| Thành phần | Đặc tả |
| --- | --- |
| Button và icon | Primary cho hành động chính, secondary cho lọc/hủy, ghost cho thao tác phụ. Danger trong xác nhận thao tác có hậu quả. Icon Lucide 16–20 px, stroke 1.75–2, icon trang trí ẩn khỏi AT. Nút icon có tên truy cập và vùng chạm 44 px. Busy giữ chiều rộng và đổi nhãn, chặn bấm lặp. |
| Input, select, checkbox | Dùng control native khi đáp ứng được tác vụ. Nhãn nhìn thấy, dấu bắt buộc kèm chữ, lỗi sát trường với `aria-invalid`, `aria-describedby`. Checkbox khoảng 18–20 px, nhãn bấm được 44 px. Giữ yêu cầu nhập tiền, mật khẩu, tháng và validation hiện hành. |
| Table | HTML table với caption hoặc tên vùng, `th scope`, cột số căn phải và `tabular-nums`. Tiêu đề có thể xuống dòng, mã và số tiền giữ một dòng khi đủ chỗ. Cột nhận diện căn/hộ/kỳ luôn tra cứu được. Trên hẹp, cuộn và focus trong wrapper đặt tên khi thực sự tràn. Giữ tất cả dữ liệu qua cuộn hoặc chi tiết. |
| Filter và pagination | Nhãn từng trường, nút Áp dụng/Tìm kiếm nhất quán. Hiện phạm vi đang lọc và cho xóa bộ lọc nếu dễ nhầm. Khi thêm lọc phải giữ quy tắc page reset, query từ deep link, tập xuất CSV. Pagination dùng nút trước/sau, chỉ số trang đọc được, trạng thái biên rõ. |
| Modal, drawer, dropdown | Dialog cho quyết định ngắn, drawer cho chi tiết/ngữ cảnh khi phù hợp. Có tên, focus vào nội dung thích hợp, giới hạn Tab khi modal, Escape theo quy tắc tác vụ, trả focus về trigger, lớp nền inert. Khi tiến trình ghi chờ phản hồi, giữ nguyên khóa thao tác và khả năng hồi phục. Dropdown điều hướng dùng disclosure với button; nếu là menu hành động dùng phím mũi tên, Home/End, Escape theo pattern menu. |
| Badge và status | Badge nhỏ, dùng màu ngữ nghĩa và nhãn chữ. “Thu một phần” dùng cảnh báo, “Đã thanh toán” dùng success, “Chưa xác định kết quả” dùng cảnh báo duy trì. Trạng thái lịch sử đã đảo có nhãn riêng. |
| Toast và alert | Toast thông tin/thành công dùng `role=status`, lỗi cần chú ý dùng `role=alert` tại vùng liên quan. Lỗi chặn, lỗi phiên và phục hồi bám tại ngữ cảnh đến khi xử lý. Nút đóng đặt tên và focus được. |
| Loading, skeleton, empty và error | Giữ chỗ tương ứng với nội dung, dùng `aria-busy` và một thông báo tải, tránh đọc từng dòng skeleton. Phân biệt trống và không có kết quả lọc. Error có lời giải thích và Thử lại khi thao tác có thể lặp an toàn. |
| KPI và chart | Một KPI gồm nhãn, số, đơn vị và phạm vi. ADMIN xem phải thu/đã thu/còn phải thu theo kỳ và cư trú; CASHIER xem hoạt động hôm nay, dư nợ và quỹ mở. Đặt số và căn hàng, giữ nguyên dữ liệu API, tách thu bắt buộc với đóng góp. Chart tỷ lệ theo tháng có nhãn tháng, số %, tên truy cập và danh sách dữ liệu tương ứng. Dùng thanh/progress hiện có trước khi cân nhắc thư viện biểu đồ. |
| Print | A4, lề mục tiêu 12 mm, chữ 10–11 pt, đen trên trắng; tách phiếu thu và thông báo theo hộ. Ẩn chrome ứng dụng, nút thao tác, toast. Hiện đầy đủ mã, căn/hộ, kỳ, tiền, thời điểm, dấu bản nháp/bản lưu; dùng header bảng lặp, cho ngắt trang giữa hàng hợp lệ, giữ khối ký tên nếu có. |

## Accessibility và chuyển động

- Mục tiêu WCAG 2.2 AA cho giao diện, kiểm tra tương phản chữ thường 4,5:1, chữ lớn và hình thể control/focus 3:1. Cặp chữ và nền cụ thể được đo trong audit nghiệm thu.
- Thêm liên kết bỏ qua điều hướng đến nội dung, landmark và tiêu đề trang có cấu trúc. Tất cả chức năng có thể dùng bàn phím, focus nhìn thấy, đúng thứ tự và ít nhất còn hiện một phần khi có vùng sticky.
- Không dùng màu làm tín hiệu duy nhất. Khi đổi route hoặc mở bước xác nhận, focus chuyển đến vị trí hợp lý. Lỗi form có thể đọc bằng trình đọc màn hình, nút đổi trạng thái có nhãn rõ.
- Với `prefers-reduced-motion: reduce`, bỏ animation trang trí và hiệu ứng trượt, dùng chuyển trạng thái tức thì. Nội dung và trạng thái vẫn hiện đầy đủ.

Đo trước trên token đề xuất: chữ trắng trên blue-700 đạt 6,70:1, sky-200 trên navy-950 đạt 11,08:1, bốn cặp trạng thái đạt 6,15–7,15:1. Viền slate-500 trên nền trắng đạt 4,76:1. Kiểm lại các trạng thái thực tế, nền lồng và focus ở UI.2. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C APG Modal Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
