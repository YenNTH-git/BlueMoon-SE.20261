# Kiến trúc v1

BRS 2.0 giữ kiến trúc React, Spring Boot và MySQL ở tài liệu này. Ma trận quyền, luồng sau khi chốt, tình trạng cư trú và ghi nhận thu hiện hành được mô tả ở [API BRS](API.md) và [quyết định](DECISIONS.md). Các màn hình và quyền dự kiến bên dưới thuộc thiết kế trước BRS.

Đề xuất một ứng dụng Spring Boot chia module nghiệp vụ, một React SPA và một MySQL local. React tổ chức theo tính năng, dùng Vite và React Router. Backend Java 17 dùng Spring MVC, Security, Validation, Data JPA và Flyway. Cấu trúc dự kiến gồm `frontend/src/features`, `frontend/src/components`, `frontend/src/api` và `backend/src/main/java/.../{identity,housing,billing,collections,reporting,audit}`. Trong từng module, controller chuyển DTO sang service, service kiểm tra nghiệp vụ và mở transaction, repository đọc ghi DB.

```mermaid
flowchart LR
  BQT[Ban quản trị, thủ quỹ và chủ hộ] --> UI[React SPA]
  UI -->|REST JSON cùng origin| SEC[Spring Security]
  SEC --> MVC[Controllers và DTO]
  MVC --> SVC[Services nghiệp vụ]
  SVC --> JPA[Repositories]
  JPA --> DB[(MySQL)]
```

## Luồng và màn hình

- Đăng nhập → điều hướng theo quyền → trang tổng quan. Căn hộ → chi tiết hộ → nhân khẩu → lịch sử cư trú. Danh mục → đơn giá → kỳ nháp và tổng xem trước → chốt → thông báo theo hộ.
- Tra cứu khoản thu theo mã căn và tháng → xem số dư → nhập tiền → chờ máy chủ xác nhận → mở biên nhận nếu chức năng được duyệt. Đóng góp ghi riêng dưới đợt đang mở. Báo cáo kỳ bắt buộc và báo cáo đóng góp có bảng riêng.
- Sidebar và bảng lọc cho màn rộng, menu thu gọn trên màn nhỏ. Biểu mẫu có nhãn, focus và lỗi theo trường. Hiện rõ trạng thái tải, rỗng, từ chối và kết quả thu chưa xác nhận. Hiển thị tiền VND và ngày theo giờ Việt Nam.

## Quyền dự kiến

| Nghiệp vụ | Quản trị BQT (ADMIN) | Thủ quỹ (CASHIER) | Chủ hộ (USER, US27) |
| --- | --- | --- | --- |
| Cấp tài khoản, ghi hồ sơ cư trú, đăng ký xe, biểu phí, chốt kỳ | Có | Không | Không |
| Đọc hồ sơ | Theo quyền nghiệp vụ | Chỉ mã căn và thông tin phục vụ thu | Căn và thành viên hộ của mình |
| Xem khoản thu, ghi thu bắt buộc hoặc đóng góp | Đọc | Đọc và ghi | Đọc khoản và giao dịch của hộ mình |
| Nhập khoản thu hộ điện, nước, internet (US26) | Đọc công nợ | Có | Không |
| Yêu cầu thêm nhân khẩu, phản ánh | Duyệt hoặc từ chối | Không | Gửi và xem kết quả |
| Xuất cư dân, hủy giao dịch | Quyền riêng được cấp | Mặc định không | Không |
| Báo cáo | Theo quyền đọc báo cáo | Theo quyền đọc báo cáo | Không |
| Hồ sơ và mật khẩu cá nhân | Của mình | Của mình | Đổi mật khẩu |

Khởi đầu với phiên phía máy chủ và cookie HttpOnly, SameSite, Secure khi dùng HTTPS. Dùng CSRF token cho yêu cầu thay đổi trạng thái, kể cả đăng nhập/đăng xuất. Dev dùng proxy cùng origin, demo dùng reverse proxy hoặc phục vụ bản build cùng origin. Kiểm tra quyền ở route và service, lọc trường bằng DTO. Băm mật khẩu, hết hạn phiên, giới hạn thử đăng nhập và tránh log thông tin định danh nhạy cảm.

## Đối chiếu mã mẫu giảng viên

Các đường dẫn sau tính từ `reference/cnpm-template-main/`. Kết luận dựa trên đọc tĩnh.

| Mã nhóm | Bằng chứng template | Mức phù hợp và hướng sử dụng |
| --- | --- | --- |
| US01–04, US24, TS01 | `AuthController`, `HomeSecurity`, `AdminListUserController`, enum `Role`, `FrontEnd/src/services/apiConfig.js` | Có login, cấp tài khoản, đổi mật khẩu. Mẫu dùng JWT phía trình duyệt và ADMIN/RESIDENT, kèm đăng ký OTP. Tham khảo DTO, form và thông báo lỗi. Xây quyền BQT/thủ quỹ và phiên cùng origin theo thiết kế. |
| US05–09, TS07 | `ApartmentAPIController`, `AdminListApartmentController`, `ResidentController`, `Resident`, `ExcelExportUtil` | Có danh sách, lọc, thao tác căn hộ và dữ liệu cư dân. Tham khảo bảng, modal và kỹ thuật xuất. Bổ sung hộ, lịch sử cư trú, tập trường được phép và nhật ký xuất. |
| US10–14 | `BillType`, `ApartmentFeeUnit`, `BillService`, `AdminNotificationController`, `views/admin/utilities` | Có tạo hóa đơn, đơn giá và thông báo. Tham khảo bố cục lập/lọc khoản thu. Thiết kế riêng danh mục cấu hình, lịch đơn giá hiệu lực, đợt tự nguyện, kỳ nháp/chốt và ảnh chụp đơn giá. |
| US15–20, TS05 | `BillAPIController`, `AdminBillController`, `BillService.confirmPayment`, `Bill` | Có lọc, đánh dấu đã trả, xóa hóa đơn. Bill dùng `Double` và trạng thái thanh toán toàn hóa đơn. Thiết kế riêng sổ giao dịch từng phần, mã thao tác, biên nhận và đảo giao dịch. |
| US21–23, TS02–04, TS06 | `views/admin/default`, `views/admin/bill`, `BillRepository` | Tham khảo bảng, biểu đồ và bộ lọc. Báo cáo phải tính từ giao dịch hiệu lực. Viết quy trình khôi phục và audit riêng. |
| US25–27 | `ApartmentFeeUnit`, `views/admin/utilities`, `views/user/payment`, `routes.js` | Có thành phần giao diện hoặc cấu hình liên quan. Backlog giữ ưu tiên gốc Won’t v1. Phần mở rộng ngày 13/12/2026 dùng thiết kế riêng: `household_vehicles` (V18), khoản thu hộ nhập tay (V19) và cổng chủ hộ role USER (V20). Các route bảo mật hoặc nhánh QR trong mẫu không được dùng. |

Mẫu dùng Spring Boot 3.4.3, Java 17, React 18, Chakra UI, TanStack Table, Axios và react-scripts. Có cả Thymeleaf, tài nguyên giao diện demo và Docker Compose MySQL. Giữ mẫu tại chỗ, đối chiếu giấy phép thành phần trước khi sao chép. Có thể áp dụng lại cách dùng bảng, phân trang, bộ lọc, validation và cấu trúc service sau khi kiểm tra AC. Dùng bản cấu hình mới với bí mật từ môi trường và tài khoản DB giới hạn quyền.
