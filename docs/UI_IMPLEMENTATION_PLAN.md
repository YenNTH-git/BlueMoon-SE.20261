# Kế hoạch triển khai UI.2–UI.8

Điểm xuất phát UI.1 là `c57a81e`. Chủ dự án đã duyệt [Design System](DESIGN_SYSTEM.md) trước khi bắt đầu UI.2. UI.2–UI.8 triển khai theo các checkpoint local trên `feat/ui-redesign`. Xem [PROGRESS](PROGRESS.md) để đối chiếu kết quả từng đợt.

## Cách phối hợp skill

| Skill | Đầu vào và phần việc |
| --- | --- |
| `ui-ux-pro-max` | Dùng nhu cầu vận hành chung cư, hai vai trò và React để đánh giá bố cục, mật độ, form và khả năng truy cập. |
| `design-system` | Chuẩn hóa token ba lớp và đặc tả thành phần. Tài liệu này tham chiếu một hệ thống duy nhất. |
| `ui-styling` | Chuyển pattern form, bảng, dialog và responsive sang JSX/CSS hiện tại; ưu tiên control native và Lucide. |
| `brand` | Chốt wordmark, hệ màu, cách viết tiếng Việt, nhãn thao tác và trạng thái theo một bộ hướng dẫn. |
| `design-taste-frontend` | Rà phân cấp, căn lề, tương phản và độ rõ của nội dung ở nhiều viewport; bỏ yêu cầu mang tính marketing khi áp dụng vào workspace. |
| `unslop` | Audit sau mỗi nhóm màn về khoảng cách, màu, icon, copy và hiệu ứng; giảm các cụm trang trí lặp. |
| `hallmark` | So baseline về khả năng thao tác, bố cục, focus và responsive. Dùng kiểm tra thủ công/Playwright đã duyệt khi phù hợp. |
| `design` | Điều phối áp dụng các nguyên tắc, dùng dữ liệu và luồng BlueMoon để quyết định nếu khuyến nghị khác nhau. |

UI.1 dùng SKILL.md như tài liệu tham chiếu và Playwright hiện có để quan sát kết quả thực tế. Có thể dùng truy vấn đọc cục bộ của `ui-ux-pro-max` hoặc validator token ở giai đoạn triển khai sau khi rà script và đầu ra. React + Vite + JSX/CSS tiếp tục là mặc định. Nếu có nhu cầu component phức tạp, đánh giá khoảng trống cụ thể, a11y và chi phí trước khi đề xuất thư viện.

## Các đợt triển khai dự kiến

| Đợt | Nhóm màn hình và kết quả | Tệp dự kiến trong `frontend/src` | Tiêu chí |
| --- | --- | --- | --- |
| UI.2 · Nền tảng | Token, shell, sidebar/header, drawer mobile, skip link, page header, input, table, filter, pagination, feedback. Dùng danh sách căn hộ làm lát cắt kỹ thuật. | `styles.css`, tệp token CSS, `components/Layout.jsx`, `components/Management.jsx`, `modules.js`, `main.jsx` nếu cần quản lý focus sau chuyển trang, `features/Apartments.jsx` | UI-AC01–04, UI-AC06, UI-AC12 |
| UI.3 · Tổng quan | KPI và thao tác theo vai trò, health gọn, giao dịch gần đây, chart tỷ lệ có nhãn số. | `features/Overview.jsx`, `features/FinancialSummary.jsx`, phần dùng chung `PaymentTable` trong `features/Transactions.jsx` nếu cần, CSS | UI-AC04, UI-AC05, UI-AC12 |
| UI.4 · Cư trú | Căn hộ, hộ, nhân khẩu, lịch sử cư trú, bộ lọc và xuất CSV theo quyền. | `features/Apartments.jsx`, `features/Households.jsx`, CSS | UI-AC03, UI-AC04, UI-AC06 |
| UI.5 · Biểu phí, kỳ và thu | Danh mục/đơn giá, kỳ và cảnh báo, khoản phải thu, form xem lại, phục hồi. Có thể chia PR “Biểu phí và kỳ” và “Thu và phục hồi”. | `features/FeeTypes.jsx`, `FeeRates.jsx`, `BillingPeriods.jsx`, `MandatoryCollections.jsx`, `ChargeHistory.jsx`, `PaymentForm.jsx`, `PaymentRecovery.jsx`, CSS | UI-AC03, UI-AC04, UI-AC07, UI-AC08, UI-AC12 |
| UI.6 · Giao dịch, góp và báo cáo | Tra cứu và drill-down, lịch sử quỹ, ghi góp, báo cáo theo tab, CSV. | `features/Transactions.jsx`, `Campaigns.jsx`, `ContributionForm.jsx`, `Reports.jsx`, `FinancialSummary.jsx`, CSS | UI-AC04, UI-AC05, UI-AC08, UI-AC09 |
| UI.7 · Tài khoản và in | Đăng nhập, hồ sơ, mật khẩu, tài khoản thủ quỹ, phiếu và thông báo A4. | `features/Login.jsx`, `AccountProfile.jsx`, `AccountPassword.jsx`, `Accounts.jsx`, print markup trong `Transactions.jsx` và `BillingPeriods.jsx`, CSS | UI-AC02, UI-AC03, UI-AC10, UI-AC11 |
| UI.8 · Hồi quy và bàn giao | So sánh ảnh, Edge và Chrome, keyboard, zoom, mobile, đọc lỗi, PDF, smoke luồng thật hai vai trò trên MySQL cô lập. | Chỉ các tệp frontend cần sửa lỗi tìm thấy, smoke hiện có nếu selector buộc đổi, `docs/PROGRESS.md`. | Toàn bộ UI-AC áp dụng, kèm mã workbook tương ứng |

## Điều kiện chuyển đợt

1. Chủ dự án duyệt thiết kế B lai A/C, bảng màu và lối vào tác vụ. Cần chốt cụ thể cách trình bày bảng mobile và hộp xác nhận thu trong UI.2/UI.5 từ tương tác thử nghiệm.
2. Cập nhật ảnh sau thay đổi cùng fixture và viewport với baseline. Kiểm tra ở lối vào thực tế. Giữ định danh route, query, request, CSRF, phiên, quyền và các phép tính máy chủ. Khi sửa component dùng chung, đối chiếu mọi caller.
3. Chạy build và smoke theo đợt. Dùng schema/tài khoản kiểm thử độc lập và dữ liệu giả lập cho ca ghi. Lưu kết quả, ảnh và PDF local, ghi SHA, môi trường, AC và hạn chế trong PROGRESS. Bằng chứng fixture xác nhận trình bày/điều hướng; bằng chứng API thật xác nhận phân quyền và ghi dữ liệu.
4. Dừng tại checkpoint local để chủ dự án nghiệm thu. Chỉ xuất bản hoặc tích hợp khi được cấp quyền ở yêu cầu tiếp theo. Ghi câu hỏi còn mở trong [DECISIONS](DECISIONS.md).
