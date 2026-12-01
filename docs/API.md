# Hợp đồng REST đề xuất

Prefix /api/v1, JSON UTF-8, tháng YYYY-MM, ngày YYYY-MM-DD, timestamp ISO 8601. Tiền, diện tích và ID là chuỗi trong JSON. Danh sách dùng page từ 0, size 20 (tối đa 100), sort theo trường cho phép và ID để kết quả ổn định. Trả items, page, size, total.

Q là quản trị BQT, T là thủ quỹ, X là quyền xuất, H là quyền hủy, R là quyền báo cáo. Máy chủ kiểm tra quyền theo dữ liệu. Client lấy CSRF token trước yêu cầu ghi và lấy lại sau khi đổi phiên.

| Method và path | Quyền | Hành vi | Story |
| --- | --- | --- | --- |
| GET /auth/csrf | Công khai | Lấy CSRF token cùng origin | TS01 |
| POST /auth/login | Công khai | login, password → 200 thông tin phiên, lỗi chung 401 | US01 |
| POST /auth/logout | Đã đăng nhập | Hủy phiên, 204 | TS01 |
| GET, PATCH /me | Đã đăng nhập | Hồ sơ của mình, chỉ sửa liên hệ được duyệt | US01, US04 |
| POST /me/password | Đã đăng nhập | currentPassword, newPassword → 204 | US03 |
| POST /accounts | Q | login, role, displayName, initialPassword → 201, ghi người cấp | US02, US24 |
| GET, POST /apartments | Q, T đọc tối thiểu | Lọc code/floor hoặc tạo với code, floor, areaM2, household | US05, US09 |
| GET, PATCH /apartments/{id} | Q, T đọc tối thiểu | Xem hoặc sửa trường được duyệt | US05 |
| GET, POST /households/{id}/residents | Q | Danh sách hoặc thêm fullName và trường đã duyệt | US06, TS07 |
| GET /residents | Q | Lọc mã căn và trường được phép | US09 |
| GET, POST /residents/{id}/residency-events | Q | Lịch sử hoặc ghi type, startOn, endOn | US07 |
| POST /resident-exports | X | Tiêu chí bắt buộc, trả tệp với tập trường cho phép và ghi audit | US08, TS07 |
| GET, POST /fee-types | Q | Danh mục hoặc tạo code, name, nature | US10 |
| PATCH /fee-types/{id} | Q | Ngừng áp dụng theo quy tắc hiệu lực | US10 |
| GET, POST /fee-types/{id}/rates | Q | Lịch sử hoặc thêm effectiveMonth, unitPrice | US11, US24 |
| GET, POST /campaigns | Q, T đọc | Danh sách hoặc mở đợt bằng feeTypeId, title, startOn, endOn | US12 |
| POST /campaigns/{id}/close | Q | Đóng đợt, 204 | US12 |
| GET, POST /billing-periods | Q | Danh sách hoặc tạo nháp từ month, dueOn, trả tổng và revision | US13 |
| GET /billing-periods/{id}/charges | Q | Khoản thu của kỳ, có phân trang | US13 |
| POST /billing-periods/{id}/regenerate | Q | Tái lập nháp với revision hiện tại | US13 |
| POST /billing-periods/{id}/finalize | Q | revision của bản đã xem → 200 kỳ chốt | US13 |
| GET /billing-periods/{id}/notices/{householdId} | Q | Từng dòng phí, kỳ và tổng của hộ sau chốt, có bản in | US14 |
| GET /charges | Q, T | Lọc apartmentCode, month, feeTypeId, paymentStatus, trả amount, paid, balance | US17, US20 |
| POST /payments | T | chargeId hoặc campaignId và householdId, amount. Bắt buộc Idempotency-Key UUID | US12, US15, US19 |
| GET /payments/operations/{operationId} | T | Tra kết quả do chính tài khoản gửi | TS05, US19 |
| GET /payments/{id}/receipt | Q, T | Mã, căn, ngày, kỳ/đợt, phí và tiền. Đã đảo trả 409 | US16 |
| POST /payments/{id}/reversals | H | reason → 201 và số dư mới, lặp trả 409 | US18 |
| GET /reports/campaigns/{id} | R | totalReceived và paymentCount hiệu lực | US21 |
| GET /reports/billing-periods/{id} | R | totalDue, totalReceived, balance cho phí bắt buộc | US22 |
| GET /reports/reconciliation | R | from, to, operatorId tùy chọn → số lượt và tiền thu, đảo, ròng | US23 |

Ví dụ thu bắt buộc với Idempotency-Key mới và body `{"chargeId":"42","amount":"100000"}`, kết quả 201 với `{"id":"810","receiptCode":"BM-810","chargeId":"42","amount":"100000","balance":"200000","receivedAt":"2026-12-01T09:30:00Z"}`. Lặp cùng người và payload trả 200 với giao dịch gốc. Đổi người hoặc payload trả 409. Nếu mạng gián đoạn, hiển thị “Chưa xác nhận” rồi tra hoặc gửi lại với cùng mã. Chỉ hiện thành công sau phản hồi xác nhận.

Lỗi trả {code, message, fieldErrors, requestId}. Dùng 400 cho dữ liệu sai, 401 cho phiên thiếu/hết hạn, 403 cho thiếu quyền, 404 cho đối tượng không tìm thấy, 409 cho trùng định danh/kỳ, revision cũ, trạng thái sai hoặc vượt số dư.

## API đã triển khai ở giai đoạn nền tảng

- `GET /api/v1/health` công khai, truy vấn `SELECT 1` qua datasource. HTTP 200 trả `status` và `database` đều là `UP`. Lỗi truy vấn DB trả HTTP 503.
- `GET /api/v1/auth/csrf` trả `headerName` và `token`. `POST /api/v1/auth/login` và `POST /api/v1/auth/logout` dùng token cùng cookie phiên. Lấy token mới sau đăng nhập.
- `POST /api/v1/auth/login` và `GET /api/v1/me` trả `login` và `authorities`. `POST /api/v1/auth/logout` trả 204. Các đường dẫn còn lại trong hợp đồng trên là thiết kế.
