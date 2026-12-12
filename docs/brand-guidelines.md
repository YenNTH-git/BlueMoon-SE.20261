# Nhận diện BlueMoon

BlueMoon là công cụ làm việc hằng ngày của Ban quản trị và thủ quỹ chung cư. Giao diện cần cho người dùng thấy đang làm việc với căn, hộ, kỳ hoặc giao dịch nào, trạng thái hiện tại và bước tiếp theo.

## Nhận diện thị giác

- Wordmark **BlueMoon**, viết liền và giữ chữ B, M hoa. Dùng biểu tượng trăng Lucide hiện có trong ô vuông 36 px, nền xanh, nét trắng. Đi cùng wordmark trong sidebar và màn đăng nhập.
- Nền sáng trung tính, sidebar xanh navy, xanh lam cho thao tác chính. Màu trạng thái luôn đi cùng nhãn tiếng Việt. Token chính thức nằm trong [Design System](DESIGN_SYSTEM.md).
- Dùng một họ icon nét từ Lucide. Hình minh họa chỉ xuất hiện khi mang thông tin cần thiết cho tác vụ. Chất lượng dashboard đến từ khoảng cách, thứ tự thông tin, căn số và phản hồi thao tác.
- Tên vai trò trong giao diện là **Ban quản trị** và **Thủ quỹ**. `ADMIN` và `CASHIER` dùng trong tài liệu kỹ thuật và hợp đồng hiện hành.

## Ngôn ngữ

| Tình huống | Cách viết |
| --- | --- |
| Hành động tài chính | “Xem lại”, “Xác nhận ghi thu”, “Xem và in phiếu”. Giai đoạn xem lại ghi “Chưa gửi”, kết quả chưa rõ ghi “Chưa xác định kết quả”. |
| Thao tác có hậu quả | “Chốt kỳ thu tháng 12/2026”, “Khóa tài khoản”, “Đóng quỹ”. Nêu đối tượng và hậu quả ngay tại điểm xác nhận. |
| Tình trạng khoản phải thu | “Chưa thu”, “Thu một phần”, “Đã thanh toán”. Tách “Đã đảo trước BRS” trên bản lưu giao dịch. |
| Dữ liệu rỗng | “Không tìm thấy khoản phải thu theo bộ lọc.” Gợi ý xóa bộ lọc khi phù hợp. Dùng “Chưa có kỳ thu” khi danh sách thực sự trống. |
| Lỗi | Mô tả tác vụ thất bại, nêu hướng khắc phục tại chỗ. Giữ lời nhắc đối soát khi chưa biết kết quả ghi thu. |
| Tiền và ngày | Định dạng `vi-VN`, hiển thị đơn vị đồng rõ ràng. Dùng giờ Việt Nam cho chứng từ và báo cáo theo quy tắc hiện hành. |

Nhãn nút ưu tiên động từ, tiêu đề ưu tiên danh từ chỉ đối tượng. Giữ dấu tiếng Việt đầy đủ trong tiêu đề, tên cư dân và chứng từ. Kiểm tra dấu và cách xuống dòng bằng chuỗi dài trước khi đưa thay đổi lên giao diện.
