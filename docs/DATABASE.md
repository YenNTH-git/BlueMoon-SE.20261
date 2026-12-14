# Thiết kế cơ sở dữ liệu v1

## V23 · Số liệu tòa A theo đề

- `buildings` thêm `location`, `construction_start_year`, `completion_year`, `site_area_m2`, `total_floors`, `kiosk_floors`, `podium_floors`, `residential_floors` và `penthouse_floors`. Tòa A ghi ngã tư Văn Phú, 2021–2023, khu đất 450 m², 30 tầng = 1 kiot + 4 khối đế + 24 nhà ở + 1 penthouse. Ràng buộc CHECK giữ tổng số tầng và các số liệu này.
- `apartments.floor_zone` là cột sinh STORED: `KIOSK` cho tầng 1, `PODIUM` cho tầng 2–5, `RESIDENTIAL` cho tầng 6–29 và `PENTHOUSE` cho tầng 30. Entity Java không ánh xạ cột này.
- Trigger `trg_apartments_floor_area_bi/bu` chạy sau trigger V12. Trigger chặn căn lớn hơn diện tích khu đất và chặn tổng diện tích một tầng vượt 450 m² khi thêm căn hoặc đổi diện tích, tầng. Dữ liệu cũ không bị chặn hồi tố. Backend khóa dòng tòa A trước khi kiểm tra, nên các yêu cầu tạo căn đồng thời được xét lần lượt, và trả `APARTMENT_AREA_EXCEEDS_SITE` hoặc `FLOOR_AREA_EXCEEDS_SITE`.
- View `building_floor_usage` (`SQL SECURITY INVOKER`) liệt kê đủ 30 tầng, gồm loại tầng, số căn, diện tích đã dùng và còn trống.
- `Start-BlueMoon.ps1 -UseExistingSchema` và `scripts/seed-demo.sql` yêu cầu V23.

## V22 · Tòa A, 30 tầng

- Chỉ bản ghi `buildings.code='A'` hoạt động. Ràng buộc căn hộ kiểm tra tầng 1–30, tiền tố A và hai chữ số căn.
- `apartment_code_history` đối chiếu mã cũ với mã mới của cùng `apartment_id`. Căn khác tòa được cấp số còn trống trên đúng tầng đang lưu. Bản ghi giao dịch, phí và snapshot đã lập giữ nguyên.
- V22 chuyển yêu cầu đăng ký đang chờ và tạo phân công tòa A cho thủ quỹ còn phân công tại các tòa cũ. Lịch sử yêu cầu đã xử lý và phân công cũ vẫn tra cứu được.

## V21 · Mật khẩu khi đăng ký thủ quỹ

- `cashier_registration_requests.pending_password_hash` lưu BCrypt của mật khẩu do ứng viên đặt khi yêu cầu còn chờ. Máy chủ dùng hash đó trong thao tác duyệt, trigger V13 tạo CASHIER và phân công tòa trong cùng giao dịch.
- Sau cả hai kết quả duyệt hoặc từ chối, trường hash trong yêu cầu phải NULL. Yêu cầu lịch sử giữ nguyên dữ liệu và giao diện chỉ hiển thị trạng thái có thể duyệt.

## V20 · Cổng chủ hộ US27

- `accounts` chấp nhận role `USER`. `resident_portal_accounts` giới hạn một liên kết tài khoản cho mỗi căn và ghi hộ, chủ hộ đủ điều kiện lúc cấp.
- `resident_member_requests` và `resident_feedback` giữ nội dung, trạng thái, tài khoản gửi và thông tin ADMIN xử lý. Duyệt nhân khẩu tạo hồ sơ cư trú thật trong cùng giao dịch database. Phản ánh chỉ chuyển từ chờ xử lý sang duyệt hoặc từ chối một lần.

## V19 · Thu hộ tiện ích US26

- V19 thêm ba loại phí `UTILITY_MANUAL`. Khoản nhập tay dùng bảng `charges`, có `fee_rate_id` NULL, số lượng 1 và lưu số tiền theo thông báo tại lúc lập.
- API khóa kỳ và căn, kiểm tra hộ hiện hành, tạo khoản và ghi audit trong cùng giao dịch. Khóa duy nhất kỳ–căn–loại phí chặn khoản trùng. Các view công nợ và phiếu thu đọc khoản từ luồng chung.

## V12–V17 · Smart Database

Chi tiết ở [SMART_DATABASE_DESIGN.md](SMART_DATABASE_DESIGN.md), hợp đồng dữ liệu ở [SMART_DATA_CONTRACT.md](SMART_DATA_CONTRACT.md) và kết quả kiểm thử ở [DATABASE_TEST_REPORT.md](DATABASE_TEST_REPORT.md).

- V12 thêm `buildings` và `apartments.building_id NOT NULL`. Tòa được backfill từ `tower`; căn legacy không có mã tòa vào tòa `UNASSIGNED` (không hoạt động) chờ ADMIN rà soát. Trigger giữ `tower` đồng bộ để backend hiện tại tạo căn như cũ.
- V13 thêm `cashier_registration_requests` và `cashier_building_assignments`. Trigger BEFORE UPDATE cấp tài khoản CASHIER, phân công tòa và audit khi yêu cầu chuyển PENDING → APPROVED, nguyên tử trong một câu lệnh. Phân công không chồng lấn và chỉ ghi thêm.
- V14 thêm quan hệ với chủ hộ có neo `relationship_head_id`. Dữ liệu cũ là `UNKNOWN`, trừ chủ hộ và người thuê đã ghi rõ. View `resident_relationships` đánh dấu `NEEDS_REVIEW` sau khi đổi chủ hộ.
- V15 thêm `payments.short_code` (`PTyymm-nnnn`, `DGyymm-nnnn`) từ bộ đếm có khóa dòng, backfill giao dịch cũ và chặn sửa trường tài chính hoặc xóa giao dịch/bút toán đảo. `receipt_code` và `operation_id` giữ nguyên.
- V16 chặn sửa đơn giá đã dùng, mở lại hoặc xóa kỳ đã chốt, và thêm/sửa/xóa khoản của kỳ đã chốt.
- V17 thêm 11 view `SQL SECURITY INVOKER` cho hồ sơ căn, công nợ theo căn/tòa/kỳ, sổ giao dịch, thống kê thu và phạm vi thủ quỹ.
- Tài khoản Flyway cần thêm quyền `TRIGGER`. Server bật binary log cần `log_bin_trust_function_creators = 1`. `Setup-BlueMoonMySql.ps1` đã sinh cả hai. Nếu thiếu, V12 dừng với lỗi 1419 trước khi tạo trigger; xử lý theo quy trình migration lỗi bên dưới.
- Trigger chạy với DEFINER là tài khoản migration. Đừng thu hồi quyền SELECT/INSERT/UPDATE của tài khoản này trên schema, nếu không các thao tác ghi kích hoạt trigger sẽ lỗi.

## V11 · Khóa mã và phục hồi giao dịch

- `payment_operations` có khóa chính UUID, chủ sở hữu và thời điểm đóng mã nếu chưa ghi tiền. V11 đăng ký mã của giao dịch cũ và thêm FK ghép để liên kết tiền thu với chính chủ mã. Số tiền, nội dung gốc và giao dịch đã đảo giữ nguyên.
- Sau khi kiểm tra CASHIER, cả hai đường ghi thu khóa mã trước, rồi khóa khoản hoặc quỹ. Ghi tiền và audit trong cùng transaction. Khoản bắt buộc đọc số dư hiệu lực sau khi giữ khóa khoản với mức cô lập READ COMMITTED. Bảng `payments` tiếp tục bảo vệ UUID và mã phiếu bằng unique constraint.
- Kết thúc mã chờ dùng cùng khóa mã. Nếu đã có giao dịch thì chỉ đọc kết quả. Nếu chưa có, lưu dấu đóng và audit riêng. Không sửa hoặc xóa giao dịch gốc. Bảng mã giữ dấu đóng để yêu cầu đến trễ không thể ghi thêm.

## V10 · Phát sinh và nguồn số dư bắt buộc

- V10 thêm snapshot tên hộ và đơn vị phí cho khoản phát sinh mới. Khoản cũ giữ nguyên các trường snapshot sẵn có. Trường lịch sử còn thiếu giữ NULL. Tên hộ hiển thị dự phòng lấy theo đúng FK hộ gốc.
- `billing_generation_issues` lưu kết quả bỏ qua của lần phát sinh gần nhất theo kỳ. Chỉ cập nhật khi kỳ còn đang thu, trong transaction sinh khoản và cập nhật revision.
- View `mandatory_charge_debt` dùng `SQL SECURITY INVOKER`, chỉ lấy phí bắt buộc, loại tiền đã đảo và tính dư tối thiểu bằng 0 trên từng khoản. Căn, hộ, kỳ, khoản, dashboard, báo cáo và thông báo dùng nguồn này. Khóa duy nhất kỳ–căn–loại phí vẫn áp dụng, các khoản đã có giữ nguyên.
- Kiểm thử nâng cấp trên bản sao V9 cô lập có giao dịch mẫu `LEGACY-TXN`. Trên bản sao, thêm một dòng đảo giả lập vào `payment_reversals` cho giao dịch mẫu trước khi nâng cấp. Chạy `tests/p02_billing_smoke.py <URL> --legacy` sau migration để đối chiếu số dư.

## V9 · Biến động cư trú và hộ theo thời gian

- V9 dùng lại bảng `residency_events` và tạo view `resident_effective_status` với `SQL SECURITY INVOKER`. View chọn sự kiện có hiệu lực theo ngày Việt Nam. Khi đợt tạm hết, trở về sự kiện đến/đi còn hiệu lực hoặc giá trị lịch sử ổn định nếu có. Giữ nguyên mọi bản ghi sự kiện V1–V8 và không tạo sự kiện lịch sử suy diễn.
- Căn ghi “Đang ở” nhưng không còn thành viên hiệu lực được đưa về diện cần rà soát khi migrate. Thao tác xác nhận căn trống có audit. Sau thao tác chuyển đi hoặc xóa mềm người cuối mới, hộ đang mở được kết thúc và căn chuyển trống. Hộ tiếp theo được tạo với ID riêng.
- Thay đổi hồ sơ/chủ hộ, ghi sự kiện và xác nhận trạng thái khóa căn trước khi thay đổi. Khóa ngoại V5 và khóa duy nhất V6 tiếp tục bảo vệ chủ hộ. Lập kỳ, danh sách căn và báo cáo dùng cùng nguồn trạng thái cư trú hiệu lực.
- Cột `charges.head_name_snapshot` chỉ điền khi phát sinh khoản mới. Khoản và phiếu cũ giữ ID, tiền, mã chứng từ và hộ gốc. Khi nguồn chưa có tên lịch sử tại thời điểm lập khoản, không backfill tên theo hộ hiện tại.
- V9 và V10 tạo hai view `resident_effective_status` và `mandatory_charge_debt` với `SQL SECURITY INVOKER`. Tài khoản ứng dụng cần `SELECT` trên cả view và bảng nguồn. Quyền CRUD ở phạm vi schema do `scripts/Setup-BlueMoonMySql.ps1` cấp đã bao gồm quyền đọc này. Tài khoản Flyway có thêm `CREATE, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW` để áp dụng V1–V11 và quyền đọc/ghi để cập nhật lịch sử và dữ liệu. Tài khoản sao lưu cần `SELECT` và `SHOW VIEW`; tài khoản khôi phục cần quyền tạo bảng/view trên schema đích riêng.

## Xử lý lỗi khi khởi động MySQL và Flyway

1. Với lỗi thiếu `DB_PASSWORD`, thiết lập năm biến `DB_*` theo README trong phiên PowerShell chạy Maven. Với 1045, thử kết nối bằng CLI với chính user, host, cổng và schema từ `DB_URL` rồi nhập mật khẩu tại dấu nhắc. Có thể kiểm tra `SELECT CURRENT_USER(), DATABASE();` và `SHOW GRANTS;` khi kết nối được. Kiểm tra riêng tài khoản ứng dụng và migration.
2. Với lỗi 1142 ở V9, dùng tài khoản quản trị cấp quyền theo kết quả của `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly`. Dùng `-Database`, `-AppUser` và `-MigrationUser` nếu tên thực tế khác mặc định.
3. Dừng backend trước khi xử lý migration lỗi. Sao lưu schema, thử phục hồi sang schema riêng, rồi kiểm tra `flyway_schema_history` và đối chiếu từng câu lệnh của migration lỗi với schema thực tế. Với V9, kiểm tra cả view và cột `charges.head_name_snapshot`. MySQL có thể đã áp dụng một phần DDL.
4. Thử quy trình trên bản sao. Nếu đã phát sinh DDL một phần, khôi phục bản sao về đúng trạng thái trước migration hoặc xử lý từng đối tượng sau khi đối chiếu dữ liệu và được người phụ trách duyệt. Dùng Flyway CLI cùng phiên bản đang đóng gói trong backend. Trỏ `FLYWAY_URL`, `FLYWAY_USER`, `FLYWAY_PASSWORD` vào schema đích và đặt `FLYWAY_LOCATIONS=filesystem:backend/src/main/resources/db/migration` khi chạy từ thư mục gốc. Chạy `flyway info` để kiểm tra schema và lỗi. Khi lịch sử chỉ có lỗi đã xác minh và các checksum đã phát hành đều khớp, chạy `flyway repair` để loại dấu vết lần chạy thất bại khỏi metadata Flyway. Repair có thể đồng bộ lại checksum và metadata khác, nên dừng xử lý nếu còn mismatch chưa giải thích được.
5. Khởi động backend để Flyway chạy lại migration, rồi kiểm tra `flyway info`, lịch sử thành công, view và Health API. Giữ nguyên các migration đã phát hành, lịch sử Flyway và database đang sử dụng. Chỉ chuyển quy trình đã thử sang schema thật sau khi kiểm tra lại backup và được người phụ trách duyệt.

Để lặp kiểm tra nâng cấp, trên schema thử dừng Flyway ở V5, tạo ADMIN mẫu `brs_admin`, nạp `tests/brs_legacy_fixture.sql` rồi `tests/p01_legacy_residency_fixture.sql`. Chạy backend bình thường đến V9 và gọi `python tests/p01_residency_smoke.py <URL-kiểm-thử> --legacy` với biến đăng nhập smoke.

## Migration BRS 2.0

- V6 chuyển trạng thái tài khoản INACTIVE thành LOCKED, thêm DELETED và dấu xóa mềm. Giữ ID, lịch sử nhân khẩu và liên kết hộ. Căn cũ không xác định được tình trạng hiển thị “Cần rà soát”. Hồ sơ thiếu bằng chứng xác minh được đưa vào Chờ xác minh. Trường cá nhân chưa biết giữ trống.
- V7 thêm công thức, mô tả, đơn vị, lý do đổi giá, số lượng snapshot và cảnh báo phát sinh. Hạn nộp cũ giữ trong DB, kỳ mới không ghi. AREA nhân diện tích; FLAT dùng số lượng 1. Làm tròn HALF_UP đến đồng. Phí cũ chưa rõ công thức ở UNCONFIGURED, giữ nguyên bảng giá và các khoản cũ.
- V8 bổ sung căn, người nộp, phương thức, ghi chú và snapshot chứng từ. Giữ ID, mã phiếu, khóa ngoại và trường lịch sử chưa biết ở NULL. Quỹ cũ thiếu thông tin vẫn xem được; dữ liệu thiếu cần nhóm quyết định. Bảng đảo cũ giữ để loại khoản đã đảo khỏi tổng hiệu lực.
- Kỳ Đang thu/Đã chốt giữ mã vật lý DRAFT/FINALIZED. Khóa duy nhất chống phát sinh trùng. Ghi tiền khóa khoản/quỹ, kiểm tra tài khoản và số dư/hạn, rồi lưu đúng một giao dịch trong transaction. Các chức năng phiếu và CSV chỉ đọc.

Trước nâng cấp, dừng ứng dụng cũ và dùng script backup. Phục hồi dump vào schema thử mới, chạy BRS để Flyway áp dụng V6–V8, so lại số bản ghi và số tiền. Rà căn `occupancy_status IS NULL`, phí `calculation_type='UNCONFIGURED'` và quỹ thiếu thông tin trước khi chuyển hệ thống. Muốn quay về bản cũ, dùng một schema khác phục hồi từ dump trước nâng cấp. Đối soát giao dịch phát sinh sau backup và giữ schema đã nâng cấp để truy vết.

Phần dưới mô tả dữ liệu và giả định trước BRS. Xem [API hiện hành](API.md).

MySQL InnoDB, utf8mb4. PK BIGINT, tiền VND DECIMAL(18,0), diện tích DECIMAL(10,2), đơn giá DECIMAL(16,4). Java dùng BigDecimal. Dùng DATE cho ngày nghiệp vụ, UTC cho thời điểm và Asia/Ho_Chi_Minh khi hiển thị. Lưu kỳ bằng ngày đầu tháng.

| Bảng | Cột và ràng buộc chính |
| --- | --- |
| accounts | id, login UNIQUE, password_hash, role, status, display_name, contact tùy chọn, created_by FK có thể rỗng cho tài khoản khởi tạo |
| apartments | id, code UNIQUE, floor, area_m2 > 0, active |
| households | id, apartment_id FK, label, started_on, ended_on tùy chọn. Đề xuất một hộ có hiệu lực mỗi căn tại một thời điểm |
| residents | id, household_id FK, full_name, current_status. Trường bổ sung chờ duyệt |
| residency_events | id, resident_id FK, type (ARRIVAL, DEPARTURE, TEMP_STAY, TEMP_ABSENCE), start_on, end_on tùy chọn và ≥ start_on, recorded_at, recorded_by FK |
| fee_types | id, code UNIQUE, name, nature (MANDATORY, VOLUNTARY), active |
| fee_rates | id, fee_type_id FK, effective_month, unit_price > 0, created_by FK, UNIQUE(fee_type_id, effective_month) |
| billing_periods | id, billing_month UNIQUE, status (DRAFT, FINALIZED), due_on, revision, finalized_at/by tùy chọn |
| charges | id, period_id FK, apartment_id FK, household_id FK, fee_type_id FK, fee_rate_id FK, area_snapshot, rate_snapshot, fee_name_snapshot, amount, UNIQUE(period_id, apartment_id, fee_type_id) |
| campaigns | id, fee_type_id FK, title, start_on, end_on tùy chọn, status (OPEN, CLOSED) |
| payments | id, receipt_code UNIQUE, đúng một trong charge_id hoặc campaign_id (FK), contribution_household_id FK bắt buộc khi thu góp, amount > 0, received_at, recorded_by FK, operation_id UNIQUE, request_fingerprint |
| payment_reversals | id, payment_id FK UNIQUE, reason, reversed_by FK, reversed_at |
| audit_events | id, actor_id FK, recorded_at, action, resource_type, resource_id, metadata JSON giới hạn trường và tiêu chí xuất |

Căn 1:N hộ theo thời gian, hộ 1:N cư dân, cư dân 1:N sự kiện. Kỳ, căn và loại phí đều 1:N khoản phải thu. Khoản phải thu hoặc đợt góp 1:N giao dịch, giao dịch 0..1 bút toán đảo. Giao dịch bắt buộc kế thừa hộ/căn từ khoản đã chốt. Không cascade delete lịch sử.

- Khóa căn khi thay hộ và kiểm tra khoảng hiệu lực. Lưu biến động và tính trạng thái trong transaction. Quy tắc hồi tố, tương lai và chồng lấn cần duyệt ở Sprint 2.
- Tính diện tích × đơn giá gần nhất có tháng hiệu lực ≤ tháng kỳ. Đề xuất làm tròn HALF_UP đến đồng. Từ chối lập kỳ khi thiếu dữ liệu. Khóa kỳ khi tái lập nháp hoặc chốt, kiểm tra revision để chốt đúng bản xem trước. Kỳ đã chốt bất biến.
- Khóa khoản phải thu khi ghi thu. Kiểm tra kỳ đã chốt và dư dựa trên tổng hiệu lực bằng truy vấn đọc nhất quán với khóa. Lưu giao dịch và audit trong một transaction. Thu góp khóa đợt, kiểm tra còn mở và lưu vào hộ hợp lệ. Nếu trùng operation_id, rollback rồi tra lại trong transaction mới, đối chiếu người thao tác và payload.
- Hủy bằng bút toán đảo và audit trong một transaction, dùng cùng thứ tự khóa đối tượng thu. Giao dịch gốc bất biến. Dư bằng tiền phải thu trừ tổng chưa đảo. Đợt góp chỉ thống kê thực thu và lượt hiệu lực. Đối soát ngày dự kiến nhóm tiền nhận theo thời điểm nhận và số đảo theo thời điểm đảo.
- Chỉ mục theo mã căn, hộ/tên cư dân, cư dân/ngày hiệu lực, căn/kỳ, khoản thu hoặc đợt trên payments, thời điểm/người thu và đối tượng/thời điểm audit. Dùng EXPLAIN để kiểm tra với dữ liệu mẫu.
- Flyway theo thứ tự tài khoản/hồ sơ → biểu phí/kỳ/audit → giao dịch. Hibernate kiểm tra schema. Dùng seed giả. Khôi phục backup vào schema kiểm thử và đối chiếu số hồ sơ, giao dịch, số dư và tổng báo cáo.

## ERD

```mermaid
erDiagram
  BUILDINGS ||--o{ APARTMENTS : "building_id"
  APARTMENTS ||--o| APARTMENT_CODE_HISTORY : "apartment_id (V22)"
  APARTMENTS ||--o{ HOUSEHOLDS : "apartment_id"
  HOUSEHOLDS ||--o{ RESIDENTS : "household_id"
  HOUSEHOLDS |o--o| RESIDENTS : "head_resident_id"
  RESIDENTS |o--o{ RESIDENTS : "relationship_head_id"
  RESIDENTS ||--o{ RESIDENCY_EVENTS : "resident_id"
  HOUSEHOLDS ||--o{ HOUSEHOLD_VEHICLES : "household_id (V18)"
  RESIDENTS ||--o{ HOUSEHOLD_VEHICLES : "registered_head_id"
  ACCOUNTS |o--o{ ACCOUNTS : "created_by"
  BUILDINGS ||--o{ CASHIER_BUILDING_ASSIGNMENTS : "building_id"
  BUILDINGS ||--o{ CASHIER_REGISTRATION_REQUESTS : "requested_building_id"
  ACCOUNTS ||--o{ CASHIER_BUILDING_ASSIGNMENTS : "cashier_id / assigned_by / ended_by"
  ACCOUNTS |o--o| CASHIER_REGISTRATION_REQUESTS : "account_id (trigger)"
  ACCOUNTS |o--o{ CASHIER_REGISTRATION_REQUESTS : "reviewed_by"
  CASHIER_REGISTRATION_REQUESTS |o--o{ CASHIER_BUILDING_ASSIGNMENTS : "registration_request_id"
  ACCOUNTS ||--o| RESIDENT_PORTAL_ACCOUNTS : "account_id (V20)"
  APARTMENTS ||--o| RESIDENT_PORTAL_ACCOUNTS : "apartment_id"
  HOUSEHOLDS ||--o{ RESIDENT_PORTAL_ACCOUNTS : "household_id"
  RESIDENTS ||--o{ RESIDENT_PORTAL_ACCOUNTS : "head_resident_id"
  RESIDENT_PORTAL_ACCOUNTS ||--o{ RESIDENT_MEMBER_REQUESTS : "account_id"
  RESIDENTS |o--o| RESIDENT_MEMBER_REQUESTS : "resident_id"
  RESIDENT_PORTAL_ACCOUNTS ||--o{ RESIDENT_FEEDBACK : "account_id"
  ACCOUNTS |o--o{ RESIDENT_MEMBER_REQUESTS : "reviewed_by"
  ACCOUNTS |o--o{ RESIDENT_FEEDBACK : "reviewed_by"
  FEE_TYPES ||--o{ FEE_RATES : "fee_type_id"
  FEE_TYPES |o--o{ CAMPAIGNS : "fee_type_id"
  ACCOUNTS |o--o{ FEE_RATES : "created_by"
  ACCOUNTS |o--o{ BILLING_PERIODS : "finalized_by"
  BILLING_PERIODS ||--o{ CHARGES : "period_id"
  BILLING_PERIODS ||--o{ BILLING_GENERATION_ISSUES : "period_id"
  APARTMENTS ||--o{ CHARGES : "apartment_id"
  HOUSEHOLDS ||--o{ CHARGES : "household_id"
  FEE_TYPES ||--o{ CHARGES : "fee_type_id"
  FEE_RATES |o--o{ CHARGES : "fee_rate_id (NULL từ V19)"
  CHARGES |o--o{ PAYMENTS : "charge_id"
  CAMPAIGNS |o--o{ PAYMENTS : "campaign_id"
  APARTMENTS |o--o{ PAYMENTS : "apartment_id"
  HOUSEHOLDS |o--o{ PAYMENTS : "contribution_household_id"
  ACCOUNTS ||--o{ PAYMENTS : "recorded_by"
  ACCOUNTS ||--o{ PAYMENT_OPERATIONS : "owner_id"
  PAYMENT_OPERATIONS ||--o| PAYMENTS : "operation_id, recorded_by"
  PAYMENT_CODE_COUNTERS ||..o{ PAYMENTS : "short_code (trigger)"
  PAYMENTS ||--o| PAYMENT_REVERSALS : "payment_id"
  ACCOUNTS ||--o{ PAYMENT_REVERSALS : "reversed_by"
  ACCOUNTS ||--o{ AUDIT_EVENTS : "actor_id"
```

## Migration bổ sung Sprint 1

- V4 thêm `accounts.auth_revision` với mặc định 0 cho tài khoản đã có. Tăng giá trị khi đổi mật khẩu, vai trò hoặc trạng thái để vô hiệu phiên đã cấp.
- V5 thêm `households.head_resident_id` có thể rỗng. Khóa ngoại ghép `(head_resident_id, id)` tham chiếu `residents(id, household_id)` để chỉ nhận chủ hộ thuộc cùng hộ. Các hộ có sẵn giữ nguyên dữ liệu.
- Nhân khẩu mới hiện dùng trường tối thiểu `full_name` và trạng thái kỹ thuật `RECORDED`. Các quy tắc biến động cư trú và bộ trường chính thức vẫn chờ duyệt.

## Sprint 3 · Sổ thu bắt buộc

- Dùng các bảng và khóa ở V1–V5. Thanh toán bắt buộc có `charge_id`, còn thanh toán tự nguyện có `campaign_id` và `contribution_household_id`. Hai luồng dùng chung khóa duy nhất `operation_id`. Dấu vân tay phân biệt loại nghiệp vụ, đối tượng và số tiền. Tái sử dụng mã chỉ khi người thao tác và payload trùng.
- Khóa dòng charges trước khi kiểm tra số tiền đã thu có hiệu lực. Ghi thanh toán và audit trong cùng giao dịch. Tra cứu tính tổng theo khoản phí, loại giao dịch đã đảo và cung cấp số dư theo bộ lọc. Lịch sử vẫn hiển thị giao dịch đã đảo.
- Backup dùng consistent snapshot và tạo dump không chứa lệnh xóa bảng. Công cụ restore kiểm thử yêu cầu schema đích có tên riêng, rỗng trước khi nạp. Dữ liệu dump chỉ lưu ở nơi giới hạn quyền truy cập, ngoài Git.
