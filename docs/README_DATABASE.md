# Cơ sở dữ liệu BlueMoon và cách chạy toàn bộ hệ thống

Tài liệu này tóm tắt database của BlueMoon và hướng dẫn chạy MySQL, backend, frontend cùng dữ liệu demo trên máy local. Chi tiết thiết kế, quyết định từng migration và cách xử lý sự cố nằm ở [DATABASE.md](DATABASE.md).

## 1. Tổng quan database

| Thành phần | Giá trị |
| --- | --- |
| Hệ quản trị | MySQL 8, InnoDB, `utf8mb4` / `utf8mb4_0900_ai_ci` |
| Schema mặc định | `bluemoon_db` |
| Quản lý schema | Flyway, migration `V1`–`V23` trong [`backend/src/main/resources/db/migration`](../backend/src/main/resources/db/migration) |
| Kiểm tra schema | Hibernate `ddl-auto=validate`, không tự tạo bảng |
| Tài khoản ứng dụng | `bluemoon_app`: `SELECT, INSERT, UPDATE, DELETE` |
| Tài khoản migration | `bluemoon_migrate`: thêm `CREATE, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW, TRIGGER`. Server cần `log_bin_trust_function_creators = 1` để tài khoản không có SUPER tạo được trigger |

Quy ước kiểu dữ liệu:

- Khóa chính `BIGINT AUTO_INCREMENT`, riêng `payment_operations` dùng UUID `CHAR(36)`.
- Tiền VND `DECIMAL(18,0)`, diện tích `DECIMAL(10,2)`, đơn giá `DECIMAL(16,4)`. Java dùng `BigDecimal`, làm tròn `HALF_UP` đến đồng.
- Ngày nghiệp vụ dùng `DATE`. Thời điểm lưu UTC và hiển thị theo `Asia/Ho_Chi_Minh`. Kỳ thu lưu bằng ngày đầu tháng.
- Không xóa cứng lịch sử: tài khoản và nhân khẩu dùng `deleted_at`, giao dịch thu được hủy bằng bút toán đảo.

### Nhóm bảng

| Nhóm | Bảng / view | Vai trò |
| --- | --- | --- |
| Tài khoản | `accounts` | ADMIN, CASHIER và USER (chủ hộ, V20), trạng thái `ACTIVE/LOCKED/DELETED`, `auth_revision` để vô hiệu phiên cũ |
| | `cashier_registration_requests` | Yêu cầu đăng ký thủ quỹ `PENDING/APPROVED/REJECTED`. Trigger cấp tài khoản khi duyệt (V13) |
| | `cashier_building_assignments` | Phân công thủ quỹ theo tòa, có lịch sử, không chồng lấn (V13) |
| Tòa nhà | `buildings` | Mã, tên, mô tả, trạng thái hoạt động. Mọi căn thuộc một tòa (V12). Từ V22 chỉ tòa A hoạt động, V23 thêm vị trí, năm xây dựng, khu đất 450 m² và cơ cấu 30 tầng |
| Cư trú | `apartments` | Căn hộ: mã, `building_id`, tòa (`tower` đồng bộ từ `buildings.code`), tầng 1–30, diện tích, `floor_zone` suy từ tầng (V23), `occupancy_status` (`OCCUPIED`, `VACANT`, NULL = cần rà soát). Tổng diện tích một tầng không vượt 450 m² |
| | `apartment_code_history` | Đối chiếu mã căn cũ và mới khi gộp về tòa A (V22) |
| | `households` | Hộ theo thời gian trên một căn (`started_on`, `ended_on`), `head_resident_id` trỏ tới chủ hộ cùng hộ |
| | `residents` | Nhân khẩu: mã, vai trò trong hộ, loại cư trú, trạng thái xác minh, quan hệ với chủ hộ (V14) |
| | `residency_events` | Đến, đi, tạm trú, tạm vắng có khoảng hiệu lực |
| | `household_vehicles` | Ô tô và xe máy đăng ký theo hộ, biển số duy nhất (V18) |
| | `resident_effective_status` (view) | Trạng thái cư trú hiệu lực theo ngày Việt Nam |
| Phí và kỳ thu | `fee_types` | Loại phí `MANDATORY/VOLUNTARY`, cách tính `AREA/FLAT/UNCONFIGURED/PARKING_CAR/PARKING_MOTORBIKE/UTILITY_MANUAL` |
| | `fee_rates` | Đơn giá theo tháng hiệu lực, có lý do đổi giá |
| | `billing_periods` | Kỳ thu theo tháng, `DRAFT` (đang thu) hoặc `FINALIZED` (đã chốt), có `revision` |
| | `charges` | Khoản phải thu theo kỳ–căn–loại phí, giữ snapshot diện tích, đơn giá, tên hộ, đơn vị |
| | `billing_generation_issues` | Căn bị bỏ qua ở lần phát sinh gần nhất của kỳ |
| | `mandatory_charge_debt` (view) | Số dư phí bắt buộc, đã loại tiền bị đảo |
| Cổng chủ hộ | `resident_portal_accounts` | Liên kết một tài khoản USER với căn, hộ và chủ hộ hiện hành (V20) |
| | `resident_member_requests` | Yêu cầu thêm nhân khẩu do chủ hộ gửi, ADMIN duyệt (V20) |
| | `resident_feedback` | Phản ánh của chủ hộ và kết quả xử lý (V20) |
| Đóng góp | `campaigns` | Đợt quyên góp theo loại phí tự nguyện, `OPEN/CLOSED` |
| Thu tiền | `payment_operations` | Mã thao tác (UUID) và chủ sở hữu, chống ghi trùng khi gửi lại |
| | `payments` | Phiếu thu: đúng một trong `charge_id` hoặc `campaign_id`, mã phiếu duy nhất, mã ngắn `PTyymm-nnnn`/`DGyymm-nnnn` (V15) |
| | `payment_code_counters` | Bộ đếm mã ngắn theo loại và tháng (V15) |
| | `payment_reversals` | Bút toán đảo, tối đa một bút toán cho mỗi phiếu |
| Kiểm toán | `audit_events` | Ai làm gì, lúc nào, trên đối tượng nào |
| View V14/V17/V23 | `resident_relationships`, `household_residency_summary`, `apartment_profiles`, `apartment_period_debt`, `building_period_debt`, `building_occupancy`, `payment_ledger`, `monthly_collection_summary`, `campaign_contribution_summary`, `cashier_assignment_overview`, `cashier_active_buildings`, `cashier_registration_overview`, `building_floor_usage` (V23) | Hồ sơ căn, công nợ theo căn/tòa/kỳ, sổ giao dịch, phạm vi thủ quỹ và diện tích đã dùng theo tầng. Xem [thiết kế](SMART_DATABASE_DESIGN.md#6-view-v14-v17-v23) |
| Flyway | `flyway_schema_history` | Lịch sử migration |

### Quan hệ chính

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

### Lịch sử migration

| Phiên bản | Nội dung |
| --- | --- |
| V1 | Tài khoản, căn, hộ, nhân khẩu, biến động cư trú |
| V2 | Loại phí, đơn giá, kỳ thu, khoản phải thu, đợt góp, audit |
| V3 | Phiếu thu và bút toán đảo |
| V4 | `accounts.auth_revision` |
| V5 | Chủ hộ `households.head_resident_id` |
| V6 | Trạng thái tài khoản BRS, xóa mềm, tòa và tình trạng căn, trường nhân khẩu |
| V7 | Cách tính phí, đơn vị, lý do đổi giá, cảnh báo phát sinh |
| V8 | Người nộp, phương thức, snapshot chứng từ |
| V9 | View `resident_effective_status`, `charges.head_name_snapshot` |
| V10 | Snapshot tên hộ và đơn vị, `billing_generation_issues`, view `mandatory_charge_debt` |
| V11 | `payment_operations` và khóa ngoại từ `payments` |
| V12 | `buildings`, `apartments.building_id` |
| V13 | Đăng ký thủ quỹ, phân công theo tòa, trigger cấp tài khoản |
| V14 | Quan hệ nhân khẩu với chủ hộ, view `resident_relationships` |
| V15 | Mã phiếu ngắn PT/DG, chặn sửa/xóa giao dịch |
| V16 | Bảo toàn đơn giá đã dùng, kỳ đã chốt và khoản phải thu |
| V17 | View hồ sơ căn, công nợ, sổ giao dịch, phạm vi thủ quỹ |
| V18 | Đăng ký xe theo hộ và hai biểu phí gửi xe |
| V19 | Ba loại phí thu hộ tiện ích và khoản nhập tay có `fee_rate_id` NULL |
| V20 | Liên kết tài khoản chủ hộ, yêu cầu nhân khẩu và phản ánh |
| V21 | Lưu hash mật khẩu do ứng viên thủ quỹ đặt khi gửi yêu cầu |
| V22 | Một tòa A, tầng 1–30, mã căn và đối chiếu mã cũ |
| V23 | Số liệu tòa A theo đề, `apartments.floor_zone`, giới hạn 450 m² mỗi tầng, view `building_floor_usage` |

Không sửa migration đã phát hành. Thay đổi schema mới dùng số phiên bản tiếp theo. Xem [thiết kế Smart Database](SMART_DATABASE_DESIGN.md), [hợp đồng dữ liệu](SMART_DATA_CONTRACT.md) và [báo cáo kiểm thử](DATABASE_TEST_REPORT.md).

## 2. Cài đặt và chạy

> **Cách nhanh:** Dùng `.\scripts\Start-BlueMoon.ps1 -Profile smart` cho `bluemoon_smart_demo` V23 đã có dữ liệu. Launcher xác minh V23 rồi chạy với Flyway tắt. `.\scripts\New-BlueMoonDemo.ps1` dành cho việc dựng một demo riêng. Xem [README](../README.md#chạy-nhanh-một-lệnh).

### Yêu cầu

- JDK 17. Backend có sẵn Maven Wrapper, không cần cài Maven.
- Node.js 24 và npm 11.
- MySQL Server 8 và MySQL CLI, đang chạy ở `127.0.0.1:3306`.

Kiểm tra nhanh trong PowerShell từ thư mục gốc repo:

```powershell
java -version
node -v
npm.cmd -v
mysql --version
Get-Service '*MySQL*'
```

### Bước 1. Tạo schema và tài khoản MySQL

Sinh câu lệnh SQL thiết lập:

```powershell
.\scripts\Setup-BlueMoonMySql.ps1
```

Đăng nhập MySQL bằng tài khoản quản trị rồi dán toàn bộ SQL vừa in:

```powershell
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u root -p
```

Script tạo `bluemoon_db`, `bluemoon_app` và `bluemoon_migrate`, cấp quyền `TRIGGER` và đặt `SET PERSIST log_bin_trust_function_creators = 1` (cần cho trigger V12–V17 khi MySQL bật binary log). MySQL in mật khẩu ngẫu nhiên của hai tài khoản đúng một lần, cần lưu lại ngay. Nếu schema và tài khoản đã có, chỉ cấp lại quyền bằng `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly`. **Database đang ở V11 phải chạy bước này trước khi nâng cấp lên V17.**

### Bước 2. Chạy backend (terminal 1)

```powershell
Set-Location backend
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/bluemoon_db'
$env:DB_USERNAME = 'bluemoon_app'
$env:DB_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu bluemoon_app' -AsSecureString)).Password
$env:DB_MIGRATION_USERNAME = 'bluemoon_migrate'
$env:DB_MIGRATION_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu bluemoon_migrate' -AsSecureString)).Password
```

**Lần đầu**, thêm biến để tạo quản trị viên đầu tiên rồi khởi động. Tên đăng nhập 3–120 ký tự ASCII, mật khẩu 8–72 byte.

```powershell
$env:BLUEMOON_BOOTSTRAP_ADMIN = 'true'
$env:BLUEMOON_ADMIN_LOGIN = Read-Host 'Tên quản trị viên'
$env:BLUEMOON_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu quản trị viên' -AsSecureString)).Password
.\mvnw.cmd spring-boot:run
```

Khi khởi động, Flyway áp dụng V1–V23 bằng `bluemoon_migrate`, sau đó Hibernate kiểm tra schema và ứng dụng tạo ADMIN. Khi log báo backend đã chạy, dừng bằng Ctrl+C, xóa biến bootstrap và chạy lại bình thường:

```powershell
Remove-Item Env:BLUEMOON_BOOTSTRAP_ADMIN, Env:BLUEMOON_ADMIN_LOGIN, Env:BLUEMOON_ADMIN_PASSWORD
.\mvnw.cmd spring-boot:run
```

Các lần sau chỉ cần đặt năm biến `DB_*` rồi chạy `.\mvnw.cmd spring-boot:run`. Backend nghe ở `http://127.0.0.1:8080`.

Biến môi trường backend:

| Biến | Mặc định | Ghi chú |
| --- | --- | --- |
| `DB_URL` | `jdbc:mysql://127.0.0.1:3306/bluemoon_db` | Đổi khi dùng schema hoặc cổng khác |
| `DB_USERNAME` / `DB_PASSWORD` | `bluemoon_app` / không có | Bắt buộc có mật khẩu |
| `DB_MIGRATION_USERNAME` / `DB_MIGRATION_PASSWORD` | giống tài khoản ứng dụng | Nên dùng tài khoản migration riêng |
| `SERVER_ADDRESS` / `SERVER_PORT` | `127.0.0.1` / `8080` | |
| `SESSION_COOKIE_SECURE` | `false` | Đặt `true` khi chạy HTTPS |

### Bước 3. Chạy frontend (terminal 2)

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Mở [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite chuyển `/api` tới `http://127.0.0.1:8080` nên trình duyệt dùng cùng origin và giữ cookie phiên. Nếu backend chạy ở địa chỉ khác, đặt `$env:BLUEMOON_API_TARGET = 'http://host:port'` trước `npm.cmd run dev`.

### Bước 4. Kiểm tra kết nối

- [http://127.0.0.1:5173/api/v1/health](http://127.0.0.1:5173/api/v1/health) qua proxy frontend, hoặc [http://127.0.0.1:8080/api/v1/health](http://127.0.0.1:8080/api/v1/health) trực tiếp. Kết quả đúng là HTTP 200 với `{"status":"UP","database":"UP"}`.
- Trong MySQL, `SELECT version, success FROM bluemoon_db.flyway_schema_history ORDER BY installed_rank;` phải có V1–V23 với `success = 1`.
- Đăng nhập bằng ADMIN vừa tạo và mở Dashboard.

### Bước 5. Nạp dữ liệu demo (tùy chọn)

[`scripts/seed-demo.sql`](../scripts/seed-demo.sql) dựng một chung cư hư cấu: tòa A trên khu đất 450 m² với 30 tầng (tầng 1 kiot, tầng 2–5 khối đế, tầng 6–29 nhà ở, tầng 30 penthouse), 72 căn ở tầng nhà ở và 1 penthouse (có người ở, trống, cần rà soát, đã đổi hộ), 195 nhân khẩu có quan hệ với chủ hộ, thường trú/tạm trú/tạm vắng, 2 ADMIN và 5 thủ quỹ tòa A (một người đã khóa), yêu cầu đăng ký chờ duyệt/đã duyệt/bị từ chối, phí DV (4.500 rồi 5.000 đ/m²) và QL (7.000 đ/m²), kỳ 10–11/2026 đã chốt, kỳ 12/2026 đang thu, căn chưa thu/thu một phần/thu đủ, 350 phiếu có mã ngắn và ba quỹ góp. Chi tiết ở [thiết kế](SMART_DATABASE_DESIGN.md#11-dữ-liệu-demo).

Chỉ dùng schema demo riêng, ví dụ `bluemoon_demo`, tạo bằng `.\scripts\Setup-BlueMoonMySql.ps1 -Database bluemoon_demo -AppUser bluemoon_demo_app -MigrationUser bluemoon_demo_migrate`. Chạy backend một lần với bootstrap ADMIN để Flyway lên V23.

1. Sinh hash mật khẩu demo. Script đọc `$env:BLUEMOON_DEMO_PASSWORD` hoặc hỏi ẩn, không ghi mật khẩu ra file:

   ```powershell
   .\scripts\New-BlueMoonDemoPasswordSql.ps1
   ```

2. Trong mysql client bằng tài khoản được tạo procedure (ví dụ `root`):

   ```sql
   USE bluemoon_demo;
   -- dán dòng SET @bluemoon_demo_password_hash = '{bcrypt}...'; vừa in
   SET @bluemoon_demo_confirm = 'bluemoon_demo';
   source D:/BlueMoon-SE.20261/scripts/seed-demo.sql
   ```

Seed từ chối khi xác nhận sai tên schema, thiếu hash, schema cũ hơn V23, chưa có ADMIN hoặc schema đã có dữ liệu. Mọi lỗi đều rollback toàn bộ. Sau khi nạp, mọi tài khoản ACTIVE/LOCKED, kể cả ADMIN bootstrap, dùng mật khẩu demo. Đăng nhập thủ quỹ bằng `thuquy.lan`, `thuquy.minh`, `thuquy.hoa` hoặc `thuquy.son` của tòa A. `thuquy.cu` vẫn bị khóa.

Muốn đặt lại mật khẩu demo cho schema đã seed, làm như bước 2 nhưng `source` file `scripts/reset-demo-passwords.sql`. Script chỉ chạy trên schema có dấu seed demo, giữ trạng thái khóa và không đụng tới giao dịch. Muốn làm lại từ đầu, tạo schema demo mới thay vì xóa dữ liệu.

## 3. Lỗi thường gặp

| Triệu chứng | Cách xử lý |
| --- | --- |
| Backend báo thiếu `DB_PASSWORD` | Đặt đủ năm biến `DB_*` trong chính terminal chạy `mvnw.cmd` |
| MySQL 1045 Access denied | Thử đăng nhập CLI bằng đúng user, host, cổng trong `DB_URL` để kiểm tra mật khẩu |
| MySQL 1142 khi chạy V9/V10 | Chạy `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly` và dán SQL bằng tài khoản quản trị |
| Health không trả HTTP 200 | Kiểm tra MySQL service, cổng 3306 và log backend |
| Frontend báo lỗi mạng khi đăng nhập | Kiểm tra backend đang chạy ở cổng 8080 hoặc `BLUEMOON_API_TARGET` |
| Port 5173 đã bị dùng | Vite dùng `strictPort`, cần dừng tiến trình đang chiếm cổng |
| Seed báo `Seed aborted: ...` | Đọc thông báo: thiếu/sai `@bluemoon_demo_confirm`, thiếu hash, chưa có ADMIN, schema cũ hơn V23 hoặc database đã có dữ liệu |
| Flyway lỗi 1419 ở V12 (`You do not have the SUPER privilege and binary logging is enabled`) | Chạy `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly`, dán SQL bằng tài khoản quản trị, rồi xử lý migration lỗi theo quy trình |
| Lỗi `PAYMENT_IMMUTABLE`, `PERIOD_FINALIZED`... khi sửa dữ liệu bằng SQL | Trigger V15/V16 bảo vệ lịch sử. Sửa sai bằng bút toán đảo hoặc kỳ mới |
| Flyway migration lỗi giữa chừng | Dừng backend và làm theo [quy trình xử lý](DATABASE.md#xử-lý-lỗi-khi-khởi-động-mysql-và-flyway) |
