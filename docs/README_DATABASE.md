# Cơ sở dữ liệu BlueMoon và cách chạy toàn bộ hệ thống

Tài liệu này tóm tắt database của BlueMoon và hướng dẫn chạy MySQL, backend, frontend cùng dữ liệu demo trên máy local. Chi tiết thiết kế, quyết định từng migration và cách xử lý sự cố nằm ở [DATABASE.md](DATABASE.md).

## 1. Tổng quan database

| Thành phần | Giá trị |
| --- | --- |
| Hệ quản trị | MySQL 8, InnoDB, `utf8mb4` / `utf8mb4_0900_ai_ci` |
| Schema mặc định | `bluemoon_db` |
| Quản lý schema | Flyway, migration `V1`–`V11` trong [`backend/src/main/resources/db/migration`](../backend/src/main/resources/db/migration) |
| Kiểm tra schema | Hibernate `ddl-auto=validate`, không tự tạo bảng |
| Tài khoản ứng dụng | `bluemoon_app`: `SELECT, INSERT, UPDATE, DELETE` |
| Tài khoản migration | `bluemoon_migrate`: thêm `CREATE, ALTER, INDEX, REFERENCES, CREATE VIEW, SHOW VIEW` |

Quy ước kiểu dữ liệu:

- Khóa chính `BIGINT AUTO_INCREMENT`, riêng `payment_operations` dùng UUID `CHAR(36)`.
- Tiền VND `DECIMAL(18,0)`, diện tích `DECIMAL(10,2)`, đơn giá `DECIMAL(16,4)`. Java dùng `BigDecimal`, làm tròn `HALF_UP` đến đồng.
- Ngày nghiệp vụ dùng `DATE`. Thời điểm lưu UTC và hiển thị theo `Asia/Ho_Chi_Minh`. Kỳ thu lưu bằng ngày đầu tháng.
- Không xóa cứng lịch sử: tài khoản và nhân khẩu dùng `deleted_at`, giao dịch thu được hủy bằng bút toán đảo.

### Nhóm bảng

| Nhóm | Bảng / view | Vai trò |
| --- | --- | --- |
| Tài khoản | `accounts` | ADMIN và CASHIER, trạng thái `ACTIVE/LOCKED/DELETED`, `auth_revision` để vô hiệu phiên cũ |
| Cư trú | `apartments` | Căn hộ: mã, tòa, tầng, diện tích, `occupancy_status` (`OCCUPIED`, `VACANT`, NULL = cần rà soát) |
| | `households` | Hộ theo thời gian trên một căn (`started_on`, `ended_on`), `head_resident_id` trỏ tới chủ hộ cùng hộ |
| | `residents` | Nhân khẩu: mã, vai trò trong hộ, loại cư trú, trạng thái xác minh |
| | `residency_events` | Đến, đi, tạm trú, tạm vắng có khoảng hiệu lực |
| | `resident_effective_status` (view) | Trạng thái cư trú hiệu lực theo ngày Việt Nam |
| Phí và kỳ thu | `fee_types` | Loại phí `MANDATORY/VOLUNTARY`, cách tính `AREA/FLAT/UNCONFIGURED` |
| | `fee_rates` | Đơn giá theo tháng hiệu lực, có lý do đổi giá |
| | `billing_periods` | Kỳ thu theo tháng, `DRAFT` (đang thu) hoặc `FINALIZED` (đã chốt), có `revision` |
| | `charges` | Khoản phải thu theo kỳ–căn–loại phí, giữ snapshot diện tích, đơn giá, tên hộ, đơn vị |
| | `billing_generation_issues` | Căn bị bỏ qua ở lần phát sinh gần nhất của kỳ |
| | `mandatory_charge_debt` (view) | Số dư phí bắt buộc, đã loại tiền bị đảo |
| Đóng góp | `campaigns` | Đợt quyên góp theo loại phí tự nguyện, `OPEN/CLOSED` |
| Thu tiền | `payment_operations` | Mã thao tác (UUID) và chủ sở hữu, chống ghi trùng khi gửi lại |
| | `payments` | Phiếu thu: đúng một trong `charge_id` hoặc `campaign_id`, mã phiếu duy nhất |
| | `payment_reversals` | Bút toán đảo, tối đa một bút toán cho mỗi phiếu |
| Kiểm toán | `audit_events` | Ai làm gì, lúc nào, trên đối tượng nào |
| Flyway | `flyway_schema_history` | Lịch sử migration |

### Quan hệ chính

```mermaid
erDiagram
  APARTMENTS ||--o{ HOUSEHOLDS : contains
  HOUSEHOLDS ||--o{ RESIDENTS : includes
  RESIDENTS ||--o{ RESIDENCY_EVENTS : records
  FEE_TYPES ||--o{ FEE_RATES : prices
  FEE_TYPES ||--o{ CAMPAIGNS : categorizes
  BILLING_PERIODS ||--o{ CHARGES : generates
  BILLING_PERIODS ||--o{ BILLING_GENERATION_ISSUES : reports
  APARTMENTS ||--o{ CHARGES : receives
  HOUSEHOLDS ||--o{ CHARGES : owes
  FEE_TYPES ||--o{ CHARGES : categorizes
  CHARGES o|--o{ PAYMENTS : receives
  CAMPAIGNS o|--o{ PAYMENTS : receives
  ACCOUNTS ||--o{ PAYMENT_OPERATIONS : owns
  PAYMENT_OPERATIONS ||--o| PAYMENTS : records
  PAYMENTS ||--o| PAYMENT_REVERSALS : reverses
  ACCOUNTS ||--o{ AUDIT_EVENTS : performs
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

Không sửa migration đã phát hành. Thay đổi schema mới phải là file `V12__...sql` trở đi.

## 2. Cài đặt và chạy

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

Script tạo `bluemoon_db`, `bluemoon_app` và `bluemoon_migrate`. MySQL in mật khẩu ngẫu nhiên của hai tài khoản đúng một lần, cần lưu lại ngay. Nếu schema và tài khoản đã có, chỉ cấp lại quyền bằng `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly`.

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

Khi khởi động, Flyway áp dụng V1–V11 bằng `bluemoon_migrate`, sau đó Hibernate kiểm tra schema và ứng dụng tạo ADMIN. Khi log báo backend đã chạy, dừng bằng Ctrl+C, xóa biến bootstrap và chạy lại bình thường:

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
- Trong MySQL: `SELECT version, success FROM bluemoon_db.flyway_schema_history ORDER BY installed_rank;` phải có V1–V11 với `success = 1`.
- Đăng nhập bằng ADMIN vừa tạo và mở Dashboard.

### Bước 5. Nạp dữ liệu demo (tùy chọn)

[`scripts/seed-demo.sql`](../scripts/seed-demo.sql) nạp dữ liệu hư cấu cho buổi demo: 24 căn, 21 hộ, 56 nhân khẩu kèm biến động cư trú, 3 thủ quỹ, phí AREA/FLAT có đổi giá, kỳ 10–11/2026 đã chốt, kỳ 12/2026 đang thu, các khoản đã thu đủ/một phần/chưa thu và ba quỹ góp.

Điều kiện: Flyway đã lên V11, đã có ADMIN và database chưa có căn, phí, kỳ hoặc quỹ. Script kiểm tra các điều kiện này và rollback toàn bộ nếu lỗi. Chạy bằng tài khoản được tạo procedure, ví dụ `root`:

```sql
source D:/BlueMoon-SE.20261/scripts/seed-demo.sql
```

Thay đường dẫn theo vị trí repo trên máy. Sau khi nạp, đăng nhập ADMIN, vào quản lý tài khoản và đặt lại mật khẩu cho `thuquy.lan`, `thuquy.minh` trước khi đăng nhập bằng thủ quỹ. `thuquy.cu` là tài khoản đã khóa.

Chỉ chạy script trên schema demo, không chạy trên dữ liệu thật. Muốn làm lại từ đầu, tạo schema demo mới thay vì xóa dữ liệu trong schema đang dùng.

## 3. Lỗi thường gặp

| Triệu chứng | Cách xử lý |
| --- | --- |
| Backend báo thiếu `DB_PASSWORD` | Đặt đủ năm biến `DB_*` trong chính terminal chạy `mvnw.cmd` |
| MySQL 1045 Access denied | Thử đăng nhập CLI bằng đúng user, host, cổng trong `DB_URL` để kiểm tra mật khẩu |
| MySQL 1142 khi chạy V9/V10 | Chạy `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly` và dán SQL bằng tài khoản quản trị |
| Health không trả HTTP 200 | Kiểm tra MySQL service, cổng 3306 và log backend |
| Frontend báo lỗi mạng khi đăng nhập | Kiểm tra backend đang chạy ở cổng 8080 hoặc `BLUEMOON_API_TARGET` |
| Port 5173 đã bị dùng | Vite dùng `strictPort`, cần dừng tiến trình đang chiếm cổng |
| Seed báo `Seed aborted: ...` | Đọc thông báo: chưa có ADMIN, schema cũ hơn V11, hoặc database đã có dữ liệu |
| Flyway migration lỗi giữa chừng | Dừng backend và làm theo [quy trình xử lý](DATABASE.md#xử-lý-lỗi-khi-khởi-động-mysql-và-flyway) |
