# Tiêu chí nghiệm thu UI BlueMoon

`UI-ACxx` là mã kiểm thử bổ sung cho UI.2–UI.8, đối chiếu sheet **AC**, **Backlog**, **Stories**, **Trace** và **NFR** của [workbook gốc](BT01_P03_Group23.xlsx) qua [REQUIREMENTS](REQUIREMENTS.md). Giữ ưu tiên gốc và áp dụng BRS 2.0 cùng các quyết định P0.1–P0.4. UI.1 cung cấp baseline với fixture, chưa nghiệm thu nghiệp vụ.

| Tiêu chí | Given / When / Then | Đối chiếu workbook |
| --- | --- | --- |
| UI-AC01 · Token | Sau khi chốt Design System, kiểm CSS các màn trong đợt. Màu, spacing, size, radius, focus, trạng thái dùng token chung. Chụp so sánh với baseline và ghi các ngoại lệ có lý do. | TS06-AC01/02 |
| UI-AC02 · Vai trò và phiên | Với khách, ADMIN, CASHIER và phiên hết hạn, vào URL trực tiếp, qua sidebar và thao tác đăng nhập/đăng xuất. Màn và hành động đúng vai trò; máy chủ chặn truy cập trái quyền hoặc hết phiên; shell phản hồi đúng như hành vi baseline. | US01-AC01/02, US20-AC02, US24-AC01/02, TS01-AC02, TS07-AC01 |
| UI-AC03 · Form và focus | Với bàn phím, mở form hoặc drawer, thử gửi thiếu trường hoặc lỗi API, đóng và mở lại. Giữ nhãn, mô tả lỗi, validation; focus vào vùng phù hợp, thấy focus và trả về trigger. Dùng Enter/Tab/Shift+Tab/Escape theo hành vi thành phần. | US06-AC02, US07-AC02, US15-AC02, TS06-AC01/02 |
| UI-AC04 · Responsive và bảng | Chạy trên 1440, 1280, 820, 390 px, thêm stress ở 320 px và 200% zoom. Không có cuộn ngang toàn trang; vùng bảng cuộn nội bộ có tên, thao tác và thông báo lỗi vẫn truy cập được. Lọc, đổi trang, trạng thái empty/error và deep link khôi phục đúng ngữ cảnh. | US09-AC01/02, US20-AC01/02, TS06-AC01/02 |
| UI-AC05 · KPI và báo cáo | Với kỳ có phí bắt buộc và đóng góp, xem dashboard hai vai trò và đổi kỳ/tab. Số phải thu, đã thu, còn thu và tỷ lệ khớp nguồn, kỳ và loại khoản. Chart đọc được tháng và giá trị bằng chữ. Lịch sử đã đảo không làm tăng số hiệu lực. | US17-AC01/02, US21-AC01/02, US22-AC01/02, US23-AC01/02 theo phạm vi hiện có |
| UI-AC06 · Cư trú | Với căn có nhiều hộ theo thời gian, tra căn, mở hộ, cập nhật hồ sơ/biến động hay chọn chủ hộ trên môi trường test. Đúng ngày hiệu lực, hộ/căn và phạm vi dữ liệu. CSV lấy đúng tiêu chí và audit xuất. | US05–US09, TS07-AC01/02 |
| UI-AC07 · Đơn giá và kỳ | Với đơn giá hiệu lực và một kỳ có khoản bỏ qua, tra giá, xem trước, phát sinh và chốt trong test. Giữ snapshot, cảnh báo, xác nhận, phiên bản, chặn phiếu thông báo chính thức khi kỳ còn nháp. CASHIER không thể cập nhật. | US10–US11, US13–US14, US24-AC01/02, TS04-AC01/02 |
| UI-AC08 · Thu và phục hồi | Với khoản còn dư và quỹ mở hợp lệ, mở form, xem lại, xác nhận trên test, mất phản hồi rồi đối soát. Đúng căn/hộ/kỳ, số tiền và phương thức; không báo thành công trước xác nhận; gửi lặp cùng mã không ghi hai lần; trạng thái còn dư và phiếu khớp API. | US12-AC01/02 theo vai trò BRS, US15–US19 theo Q06, TS05-AC01/02 |
| UI-AC09 · Tra cứu giao dịch và CSV | Với lịch sử phí/góp, giao dịch lưu trữ đã đảo và nhiều trang dữ liệu, lọc, mở deep link và tải CSV. Kết quả, bản lưu và CSV phản ánh đúng phạm vi, quyền và tham số; thao tác đảo mới không xuất hiện theo Q06. | US16-AC02, US18 theo Q06, US20–US23 theo phạm vi hiện có, TS07-AC01/02 |
| UI-AC10 · Hồ sơ và vòng đời tài khoản | Với hai vai trò và ca trùng định danh/sai mật khẩu, mở hồ sơ, đổi/reset mật khẩu, khóa, mở và xóa mềm trong test. Giữ điều kiện thao tác, xác nhận, lỗi, quyền tự sửa và vô hiệu hóa phiên theo hợp đồng. | US01–US04, US24, TS01, TS04 |
| UI-AC11 · In | Với phiếu phí/góp và thông báo theo hộ hợp lệ, in PDF A4 ở Edge và kiểm lại trên Chrome. Đủ căn, hộ/người nộp, kỳ, mã, tiền, giờ Việt Nam và ghi chú áp dụng; chữ đọc được, hàng không cắt, vùng ký phù hợp. Bản nháp và bản lưu hiện trạng thái; nút/shell không lọt vào bản in. | US14-AC01/02, US16-AC01/02 |
| UI-AC12 · Khả năng truy cập và phản hồi | Với focus, chạm, chế độ reduced motion, loading, empty và lỗi, kiểm desktop/mobile. Đo các cặp tương phản, chạy qua bàn phím, kiểm báo trạng thái, nút chạm 44 px theo Design System, tắt chuyển động không thiết yếu. Với TS02, dùng bộ dữ liệu/hạ tầng và ngưỡng workbook sau khi nhóm xác nhận. | TS02-AC01/02, TS05-AC01/02, TS06-AC01/02 |

US18 phản ánh backlog gốc. BRS Q06 chỉ giữ dữ liệu đảo lịch sử và hành vi đọc/báo cáo tương ứng. US23 giữ ưu tiên Could và kiểm hành vi hiện có; UI không tự thêm nguồn tổng hợp. US25–US27 nằm ngoài v1. TS01-AC01 và TS03 thuộc nghiệm thu bảo mật/vận hành của dự án.

## Bằng chứng cần đính kèm

- Ghi SHA, trình duyệt, kích thước, vai trò, fixture hoặc schema thử, thao tác và kết quả quan sát. Dùng kịch bản smoke BRS/P0.1–P0.4 hiện có cho hồi quy được áp dụng. Kiểm thử ghi chạy trên MySQL cô lập.
- Với accessibility, ghi tiêu chí WCAG liên quan, ảnh hoặc kết quả đo, thao tác bàn phím và trạng thái; kiểm thủ công cùng kết quả tự động. Với PDF, kiểm nội dung, dấu tiếng Việt, ngắt trang và print layout.
- Phân biệt **đạt**, **chưa đạt**, **chưa chạy** và **chờ nhóm duyệt**. Ảnh fixture và dữ liệu audit local không chứng minh AC của API thật.

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C APG Modal Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [Yêu cầu](REQUIREMENTS.md) · [Quyết định](DECISIONS.md)

## Bằng chứng UI.8

| Tiêu chí | Kết quả quan sát |
| --- | --- |
| UI-AC01, UI-AC04, UI-AC12 | Vite build đạt. Edge có 127 ảnh ở 1440, 1280, 820, 390 và 320 px; Chrome có 39 ảnh mobile. Hai lượt fixture không có lỗi JavaScript hay cuộn ngang toàn trang. Kiểm bàn phím cuộn bảng, Enter/Escape và backdrop của drawer, focus, reduced motion và loading/lỗi/thử lại/rỗng. Đo cặp màu token trong [Design System](DESIGN_SYSTEM.md). |
| UI-AC02, UI-AC03, UI-AC06, UI-AC08–10 | Smoke Edge BRS, P0.1, P0.3, P0.4 chạy qua Vite và Backend P0.4 trên schema MySQL kiểm thử cô lập. Qua kiểm quyền, hồ sơ/cư trú, CSV, tài khoản, mất phản hồi ghi thu, hết phiên, đối soát mã, in phiếu và thao tác bị chặn. |
| UI-AC05 | Dashboard mẫu hai vai trò, biểu đồ có số và các tab báo cáo chạy trên trình duyệt. Smoke BRS bảo toàn lối vào và quyền tra cứu. |
| UI-AC07, UI-AC11 | Edge kiểm phiên bản đơn giá và cảnh báo với fixture. Kiểm thử thật tạo kỳ ở schema test, mở thông báo nháp, chốt, tải CSV và in thông báo chính thức một trang A4. Phiếu thu từ baseline hai trang giảm xuống một trang với fixture; BRS cũng chạy in phiếu thật. |

Chưa chạy nguyên bộ kịch bản P0.2 phụ thuộc schema có bộ dữ liệu tiền đề riêng; môi trường test đang dùng không có bộ đó. Chưa xác nhận WCAG toàn bộ, trình đọc màn hình, thiết bị vật lý, PDF nhiều trang hay ngưỡng TS02 của workbook. Bộ chọn tháng native có thể theo ngôn ngữ hệ thống dù nhãn giao diện là tiếng Việt. Kết quả nhóm phê duyệt cho từng AC workbook giữ theo trạng thái của dự án.
