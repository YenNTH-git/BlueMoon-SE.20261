# Hợp đồng REST BlueMoon BRS 2.0

## V18–V23 · Xe, thu hộ, cổng chủ hộ, đăng ký thủ quỹ và tòa A

- Bảng "API hiện hành" bên dưới là hợp đồng đầy đủ tới V23. Các nhóm mới: đăng ký xe US25 (`/household-vehicles`), thu hộ điện, nước, internet US26 (`POST /charges/utilities`), cổng chủ hộ US27 (`/resident-portal/**`, role USER) và đăng ký thủ quỹ tự đặt mật khẩu (`/cashier-registration`, `/accounts/registration-requests`).
- Từ V22 chỉ còn tòa A hoạt động. `GET /cashier-registration/buildings` trả tòa A và máy chủ tự gán tòa A cho yêu cầu đăng ký.
- Từ V23, `POST/PATCH /apartments` nhận diện tích 20–450 m². Căn làm tổng diện tích một tầng vượt 450 m² trả 400 `FLOOR_AREA_EXCEEDS_SITE` kèm diện tích còn trống. Trùng mã vẫn trả `DUPLICATE_APARTMENT_CODE`.

## Mã giao dịch ngắn (V15)

- Mọi phản hồi có giao dịch đều thêm `shortCode`, dạng `PT2612-0001` cho phiếu thu phí và `DG2612-0001` cho phiếu đóng góp. Các phản hồi này gồm `POST /charges/{id}/payments`, `POST /payments`, `GET /payments/operations/{key}`, lịch sử theo khoản và quỹ, `/transactions`, chi tiết và phiếu.
- Mã do database sinh theo tháng Việt Nam của thời điểm thu, duy nhất và không đổi. Phần số tự mở rộng sau 9999.
- Giao diện, phiếu in và cột "Mã GD" của CSV ưu tiên `shortCode` và giữ `receiptCode` cho bản ghi thiếu mã ngắn. `/transactions?search=` tìm được theo cả hai mã.
- `receiptCode` (`BM-<uuid>`) và `Idempotency-Key` giữ nguyên để tương thích và phục hồi giao dịch.

## P0.4 · Hồ sơ và vòng đời tài khoản

- `GET /me` và đăng nhập trả `accountId, login, displayName, contact, role, status, authorities`. `PATCH /me` nhận `displayName` và/hoặc `contact` (email hoặc số điện thoại). Bỏ trường để giữ giá trị cũ, gửi `contact: null` để xóa liên hệ. Trường ngoài hợp đồng trả 400.
- ADMIN tra cứu CASHIER qua `GET /accounts?search=...&status=...&page=...&size=...` và `GET /accounts/{id}`. `PATCH /accounts/{id}` nhận tên hiển thị hoặc trạng thái ACTIVE/LOCKED. `DELETE /accounts/{id}` xóa mềm và giữ giao dịch lịch sử. Các thao tác quản lý ghi audit, gồm người thực hiện và ID tài khoản đích.
- `POST /me/password` cần `currentPassword, newPassword, confirmPassword`. `POST /accounts/{id}/password` do ADMIN thực hiện, cần `newPassword, confirmPassword`. Mật khẩu mới có tối thiểu 8 ký tự và tối đa 72 byte UTF-8. Hai API trả 204 khi thành công.
- Đổi hoặc reset mật khẩu, khóa và xóa mềm vô hiệu hóa phiên cũ ở lần yêu cầu tiếp theo. Cập nhật hồ sơ giữ nguyên phiên. Logout cần CSRF và kết thúc phiên hiện tại. Client lấy CSRF mới khi bắt đầu phiên.

## P0.3 · Phục hồi ghi thu theo UUID

- Hai API ghi thu tiếp tục nhận `Idempotency-Key` dạng UUID. Trả 201 khi ghi mới và 200 khi gửi lại cùng nội dung và cùng người ghi. Dùng lại mã với dữ liệu, mục đích thu hoặc tài khoản khác trả 409. Khi gửi từ UI, `X-Payment-Account` giúp phát hiện phiên đã đổi tài khoản trước lúc yêu cầu ghi đến máy chủ.
- `GET /payments/operations/{key}` dành cho CASHIER sở hữu mã. Trạng thái `COMMITTED` trả ID, mã phiếu, số tiền và dấu đã đảo nếu có. `CLOSED` nghĩa là mã đã kết thúc khi chưa ghi tiền. Mã chưa có kết quả hoặc thuộc người khác đều trả 404, nên 404 không chứng minh yêu cầu đã thất bại. Phản hồi không chứa người nộp hoặc ghi chú.
- `POST /payments/operations/{key}/close` yêu cầu CSRF và CASHIER sở hữu mã. Nếu đã ghi, trả kết quả gốc cho cùng chủ mã. Nếu chưa ghi, đóng mã và chặn yêu cầu ghi đến muộn. Tài khoản khác nhận 404. Có thể gọi lại để xác nhận cùng kết quả.
- Số tiền nhận là VNĐ nguyên dương, từ 1 đến 18 chữ số, nhận chuỗi chữ số hoặc JSON số nguyên. Hỗ trợ số tiền bằng nhau với UUID khác nhau. Biên nhận lịch sử đã đảo ghi rõ trạng thái lưu trữ.

## P0.2 · Kỳ thu, thông báo và công nợ

- `GET /fee-types?search=...` tìm theo tên hoặc mã phí. `GET /billing-periods?month=YYYY-MM` lọc theo tháng. `GET /billing-periods/{id}/charges?apartmentCode=...` trả khoản đã lập, có phân trang.
- `GET /billing-periods/{id}/issues` trả danh sách bỏ qua của lần phát sinh gần nhất. Mỗi dòng có mã nguyên nhân, căn hoặc loại phí nếu xác định được và cờ `requiresConfirmation`.
- `POST /billing-periods/{id}/finalize` nhận `revision` và `acceptWarnings`. Kỳ rỗng hoặc kỳ có cảnh báo chưa xác nhận trả 409. Tháng quá khứ trả 409 khi yêu cầu tạo hoặc phát sinh bổ sung. Các khoản đã lập và API ghi thu tiếp tục hoạt động theo vai trò BRS.
- `GET /billing-periods/{id}/notices` trả một dòng mỗi hộ. `GET /billing-periods/{id}/notices/{householdId}?preview=true` xem bản nháp có cờ `preview`. Khi kỳ đã chốt, kết quả là bản phát hành. `GET /billing-periods/{id}/notices/export` trả CSV một hộ mỗi dòng. Danh sách và CSV hỗ trợ `apartmentCode`. Chi tiết chính thức và CSV trả 409 với kỳ nháp.
- Chi tiết thông báo có `generatedAt`, `total`, `paid`, `balance`, thông tin hộ, căn và dòng phí có diện tích, số lượng, đơn vị và đơn giá snapshot. `GET /charges?householdId=...` lọc theo hộ chịu phí. API hộ trả `balance` theo hộ, chi tiết căn trả tổng dư theo căn gồm khoản của hộ cũ.

## P0.1 · Hồ sơ hộ và biến động cư trú

Các API dưới đây yêu cầu ADMIN. Hợp đồng đọc căn của ADMIN/CASHIER và hợp đồng ghi thanh toán tiếp tục áp dụng.

| Phương thức và đường dẫn dưới `/api/v1` | Dữ liệu và hành vi |
| --- | --- |
| `GET /residents` | Nhận thêm `scope=CURRENT\|HISTORY\|ALL` (mặc định CURRENT), `currentStatus`, `householdId` và giữ các bộ lọc cũ. Dùng `page`, `size`. Trả thêm hộ, ngày kết thúc hộ và trạng thái hiệu lực theo giờ Việt Nam. |
| `POST /residents` | Giữ đầu vào BRS, nhận thêm `householdLabel`, `householdStartedOn` cho hộ mới. Nếu không nhập ngày, ngày mở hộ là ngày vận hành hiện tại. Ngày mở hộ không phải sự kiện chuyển đến của cá nhân. |
| `GET/PATCH /residents/{id}` | GET xem cả hồ sơ đã rời hộ. PATCH nhận `fullName, phone, residencyType` cho hồ sơ thuộc hộ chưa kết thúc. Dùng thao tác riêng để đổi chủ hộ hoặc ghi biến động. |
| `GET /households`, `GET/PATCH /households/{id}` | Danh sách theo tên/mã căn, phân trang, lọc `active`. Chi tiết trả thời hạn và chủ hộ. PATCH nhận `label` khi hộ còn hiện hành. |
| `PATCH /households/{id}/head` | Nhận `residentId` thuộc hộ hiện hành. Thay chủ hộ trong một giao dịch. |
| `GET/POST /residents/{id}/residency-events` | GET trả `items,page,size,total,currentStatus`. POST nhận `type,startOn,endOn`, trả 201 và trạng thái hiện tại. Loại gồm ARRIVAL, DEPARTURE, TEMP_STAY, TEMP_ABSENCE. Đợt tạm bắt buộc ngày kết thúc. Khoảng không hợp lệ trả 400, chồng lấn hoặc sai thứ tự trả 409. |
| `GET /residents/export` | CSV theo ít nhất một trong hai bộ lọc `apartmentCode` và `currentStatus`. Ghi audit bộ lọc/phạm vi trường. CSV không chứa điện thoại. |

Xóa mềm là thao tác sửa sai hồ sơ. Chuyển đi tạo sự kiện lưu được và đọc lại sau khi đóng hộ. Chủ hộ và trạng thái căn được cập nhật cùng transaction. Báo cáo cư trú trả thêm `temporaryStay`, `temporaryAbsence` cho đợt đang hiệu lực. Khoản phải thu mới lưu tên chủ hộ tại thời điểm phát sinh. Khoản cũ tra đúng hộ gốc thông qua `charges.household_id`.

Prefix `/api/v1`. Phiên Spring Security và CSRF bảo vệ các yêu cầu ghi. JSON dùng chuỗi cho tiền và ID. A là ADMIN, C là CASHIER, U là USER (chủ hộ, V20). Công khai là không cần đăng nhập.

| Phạm vi | API hiện hành | Quyền và đầu vào chính |
| --- | --- | --- |
| Phiên và cá nhân | `GET /health`, `GET /auth/csrf`, `POST /auth/login`, `POST /auth/logout`, `GET/PATCH /me`, `POST /me/password` | Role từ server. Đổi mật khẩu cá nhân với `currentPassword, newPassword, confirmPassword`. |
| Tài khoản | `GET/POST /accounts`, `GET/PATCH/DELETE /accounts/{id}`, `POST /accounts/{id}/password` | A quản lý CASHIER. Tạo với `login, displayName, initialPassword`; đổi ACTIVE/LOCKED; reset hoặc xóa mềm. |
| Căn | `GET/POST /apartments`, `GET/PATCH /apartments/{id}` | A,C đọc danh sách và chi tiết chung. A thêm `code, areaM2` (20–450 m²) hoặc đổi `status`. Tổng diện tích một tầng vượt 450 m² trả 400 `FLOOR_AREA_EXCEEDS_SITE`. |
| Đăng ký thủ quỹ | `GET /cashier-registration/buildings`, `POST /cashier-registration`, `GET /accounts/registration-requests`, `POST /accounts/registration-requests/{id}/review` | Công khai gửi `fullName, login, phone/email, note, password, confirmPassword`, trả 204. Tòa mặc định là A. A xem hàng chờ theo `status` và duyệt với `decision` APPROVED/REJECTED, từ chối cần `reason`. |
| Nhân khẩu | `GET/POST /residents`, `GET/DELETE /residents/{id}`, `POST /residents/{id}/verify`, `GET /apartments/options` | A. Thêm với `apartmentCode, fullName, phone, role, residencyType`. |
| Xe | `GET /household-vehicles?apartmentCode=...`, `POST /household-vehicles` | A. Đăng ký với `apartmentCode, vehicleType` (CAR/MOTORBIKE), `plate`, trả 201. Căn cần có chủ hộ hiện hành, biển số duy nhất. Lỗi `VEHICLE_REQUIRES_HEAD`, `VEHICLE_PLATE_EXISTS`, `INVALID_VEHICLE_PLATE`. |
| Phí | `GET/POST /fee-types`, `GET/PATCH /fee-types/{id}`, `GET/POST /fee-types/{id}/rates` | A. Thêm phí với `name, description, unit, calculationType, unitPrice, effectiveMonth`. Thêm giá với `unitPrice, effectiveMonth, reason`. |
| Kỳ | `GET/POST /billing-periods`, `GET /billing-periods/{id}`, các đường dẫn `/regenerate`, `/finalize`, `/charges`, `/notices/{householdId}` theo kỳ | A. Tạo với `month`; bổ sung và chốt nhận `revision`. DRAFT/FINALIZED hiển thị Đang thu/Đã chốt. |
| Khoản phải thu | `GET /charges`, `GET /charges/fee-options`, `GET /charges/{id}`, `GET/POST /charges/{id}/payments` | A,C đọc. C ghi một khoản với `payerName, amount, method, note`. Thu được ở kỳ đang thu và kỳ đã chốt. |
| Thu hộ tiện ích | `POST /charges/utilities` | C. Nhận `apartmentCode, month, kind` (ELECTRICITY/WATER/INTERNET), `amount` nguyên đồng, trả 201 khoản mới. Kỳ phải tồn tại và chưa chốt, mỗi căn tối đa một khoản mỗi loại trong kỳ. Lỗi `UTILITY_PERIOD_MISSING`, `UTILITY_PERIOD_FINALIZED`, `UTILITY_CHARGE_EXISTS`, `UTILITY_APARTMENT_VACANT`. |
| Quỹ | `GET/POST /campaigns`, `GET /campaigns/{id}`, `GET /campaigns/{id}/payments`, `POST /campaigns/{id}/close` | A,C đọc. A tạo với `title, purpose, target, endOn` hoặc đóng. Server tự đóng sau ngày kết thúc giờ Việt Nam. |
| Góp | `GET /contribution-household?apartmentCode=...`, `POST /payments` | C. Ghi một quỹ với `campaignId, apartmentId, payerName, amount, method, note`. |
| Lịch sử | `GET /transactions`, `GET /transactions/{id}`, `GET /transactions/export`, `GET /transactions/{id}/receipt` | A,C xem và xuất CSV theo bộ lọc. C xem bản in; in lại không ghi tiền. |
| Dashboard và báo cáo | `GET /dashboard`, `GET /reports/fees`, `GET /reports/campaigns`, `GET /reports/residency`, `GET /reports/export` | Dashboard theo role từ server. Báo cáo và CSV dành cho A. |
| Cổng chủ hộ | `GET /resident-portal/home`, `GET /resident-portal/charges`, `GET /resident-portal/charges/{id}`, `GET /resident-portal/transactions`, `GET /resident-portal/campaigns`, `GET/POST /resident-portal/members`, `GET/POST /resident-portal/feedback` | U. Phạm vi lấy từ liên kết tài khoản, căn, hộ và chủ hộ hiện hành. Yêu cầu nhân khẩu nhận `fullName, phone, role` (MEMBER/TENANT), `residencyType`. Phản ánh nhận `content` tối đa 2000 ký tự. Gửi thành công trả 204. |
| Quản lý cổng chủ hộ | `GET/POST /resident-portal/admin/accounts`, `PATCH /resident-portal/admin/accounts/{id}`, `GET /resident-portal/admin/members`, `POST /resident-portal/admin/members/{id}/review`, `GET /resident-portal/admin/feedback`, `POST /resident-portal/admin/feedback/{id}/review` | A. Cấp tài khoản với `apartmentCode` và `account {login, displayName, initialPassword}`, mỗi căn một tài khoản. Khóa hoặc mở với `locked`. Duyệt yêu cầu với `decision` APPROVED/REJECTED, chỉ duyệt một lần. |

Hai luồng thu dùng `Idempotency-Key` UUID, phương thức `CASH`/`TRANSFER`. Ghi mới trả 201, lặp đúng yêu cầu và người thu trả 200, sai nội dung dùng lại mã hoặc vượt dư trả 409. API không có thao tác sửa, xóa, hoàn tiền hoặc mở lại kỳ/quỹ.

## Hợp đồng trước BRS

Phần dưới chỉ để truy vết Sprint 1–3. Hợp đồng đang áp dụng nằm ở bảng đầu tài liệu.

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
- `POST /api/v1/auth/login` và `GET /api/v1/me` trả `login` và `authorities`. `POST /api/v1/auth/logout` trả 204. Các API bổ sung được liệt kê bên dưới.

## API Sprint 1

Các API từ những Sprint sau trong bảng trên vẫn là hợp đồng thiết kế. Các yêu cầu ghi dưới đây dùng CSRF và phiên đăng nhập. PATCH nhận đủ các trường chỉnh sửa của biểu mẫu.

| API | Quyền | Dữ liệu |
| --- | --- | --- |
| GET, POST /accounts | Q | Danh sách phân trang hoặc tạo bằng login, displayName, role, initialPassword. Phản hồi có createdBy và status |
| PATCH /accounts/{id} | Q | displayName, role, status. Cấm tự đổi vai trò hoặc trạng thái |
| POST /me/password | Q, T | currentPassword, newPassword. Trả 204 và yêu cầu đăng nhập lại |
| GET /apartments, GET /apartments/{id} | Q, T | Q lọc theo code, floor, active và đọc chi tiết hộ đang liên kết. T chỉ lọc theo code và nhận id, code |
| POST /apartments | Q | code, floor, areaM2, active. Có thể kèm household {label, startedOn} để lưu cùng một giao dịch |
| PATCH /apartments/{id} | Q | code, floor, areaM2, active |
| GET, POST /households | Q | Lọc theo apartmentCode hoặc tạo bằng apartmentCode, label, startedOn. Mỗi căn chỉ có một hộ chưa kết thúc |
| PATCH /households/{id}/head | Q | residentId thuộc hộ đã chỉ định |
| GET /residents | Q | Lọc danh sách theo fullName, apartmentCode |
| GET, POST /households/{id}/residents | Q | Lọc theo fullName hoặc tạo bằng fullName |
| PATCH /households/{id}/residents/{residentId} | Q | fullName. Nhân khẩu phải thuộc hộ trong URL |
| GET, POST /fee-types | Q | Lọc theo code, nature, active hoặc tạo bằng code, name, nature (MANDATORY/VOLUNTARY) |
| PATCH /fee-types/{id} | Q | name, nature, active. Khi có biểu phí, khoản phải thu hoặc đợt góp tham chiếu, giữ nguyên nature. Giữ lịch sử khi ngừng áp dụng |

Đổi mật khẩu, vai trò hoặc trạng thái làm phiên được cấp trước đó mất hiệu lực. Mật khẩu ban đầu và mật khẩu mới tạm dùng quy tắc đã áp dụng lúc bootstrap, tối thiểu 12 ký tự và tối đa 72 byte UTF-8. Phản hồi tài khoản chỉ trả thông tin hiển thị và quyền.

## API Sprint 2

- Quản trị viên quản lý biểu phí và kỳ thu. Đơn giá nhập bằng `effectiveMonth` dạng YYYY-MM và `unitPrice` dạng chuỗi. Tạo kỳ dùng `month` và `dueOn`. Tái lập nháp và chốt kỳ nhận `revision` từ bản xem trước. Thông báo chỉ đọc ở kỳ chốt và có bản in từ trình duyệt.
- Quản trị viên mở đợt góp với `feeTypeId`, `title`, `startOn`, `endOn` tùy chọn. Thủ quỹ chỉ đọc danh sách. `POST /campaigns/{id}/close` trả 204, kể cả đợt đã đóng. Trạng thái OPEN/CLOSED phản ánh thao tác đóng của quản trị viên.
- Biến động cư trú do quản trị viên ghi với `type`, `startOn`, `endOn` cho đợt tạm. Lịch sử có `items`, `page`, `size`, `total`, `currentStatus`. Thêm thành công trả 201 với `currentStatus`. Quy tắc ngày là thiết lập tạm chờ nhóm duyệt.

## Bổ sung nghiệm thu US12

- Thủ quỹ tra hộ hiện hành bằng `GET /api/v1/contribution-household?apartmentCode=...`. API chỉ trả `id` của hộ và `apartmentCode`.
- Thủ quỹ ghi tiền góp qua `POST /api/v1/payments` với `Idempotency-Key` dạng UUID và body `{campaignId, householdId, amount}`. Số tiền là chuỗi VNĐ nguyên dương, tối đa 18 chữ số. Trả 201 lần đầu và 200 nếu cùng người gửi lại đúng yêu cầu. Nếu mã từng dùng cho nội dung hoặc người khác, trả 409. API chỉ nhận ghi tiền khi đợt đang OPEN và đã đến ngày bắt đầu. Quản trị viên mở/đóng đợt. Ngày kết thúc vẫn là dự kiến.
- Danh sách khoản phải thu của kỳ bổ sung `paid` và `balance` dưới dạng chuỗi. Chỉ tính các thanh toán phí bắt buộc còn hiệu lực, theo `charge_id`. Bản in thông báo giữ số tiền gốc đã chốt.

## API Sprint 3 · Khoản thu bắt buộc

- `GET /api/v1/charges` cho quản trị viên và thủ quỹ, nhận `apartmentCode`, `month`, `feeTypeId`, `paymentStatus` (UNPAID, PARTIAL, PAID), `page`, `size`. Trả danh sách khoản bắt buộc của kỳ đã chốt và `summary { amount, paid, balance }` cho toàn bộ kết quả phù hợp.
- `GET /api/v1/charges/{id}/payments` cho hai vai trò, trả lịch sử phân trang gồm mã, thời điểm, người ghi nhận, số tiền và trạng thái đảo. Khoản nháp hoặc không tồn tại trả 404.
- `POST /api/v1/charges/{id}/payments` cho thủ quỹ, body `{amount}` và header `Idempotency-Key` dạng UUID. Trả 201 khi ghi mới, 200 khi gửi lại đúng yêu cầu của cùng người thao tác, 409 khi dùng lại mã cho nội dung khác hoặc vượt dư. Thu tự nguyện tiếp tục dùng `POST /api/v1/payments` với `campaignId` và `householdId`. Khi tích hợp nên cập nhật client theo hai đường dẫn đang thực hiện.
