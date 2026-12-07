# BlueMoon

Website quản lý chung cư của nhóm 23, Đại học Bách khoa Hà Nội. Bản BRS 2.0 dùng React, Spring Boot và MySQL. Quản trị viên quản lý cư trú, giá phí, kỳ thu, quỹ và tài khoản thủ quỹ. Thủ quỹ ghi từng lần thu, tra cứu lịch sử và in phiếu. Dashboard và báo cáo dùng dữ liệu lưu trong MySQL. Xem [đối chiếu BRS](docs/BRS_GAPS.md).

## Clone và chuẩn bị môi trường

```powershell
git clone https://github.com/YenNTH-git/BlueMoon-SE.20261.git
Set-Location BlueMoon-SE.20261
java -version
node -v
npm.cmd -v
mysql --version
```

Cài JDK 17, Node.js/npm, MySQL Server và MySQL CLI nếu các lệnh trên chưa sẵn sàng. Backend đã có Maven Wrapper. Từ thư mục `backend`, dùng `.\mvnw.cmd -version` để kiểm tra. Khởi động MySQL local trước khi làm các bước bên dưới.

## Môi trường

JDK 17, Maven Wrapper 3.9.9, Node.js 24, npm 11 và MySQL local. Backend mặc định nghe `127.0.0.1:8080`. Frontend Vite proxy `/api` đến backend và giữ cookie cùng origin.

## Chuẩn bị MySQL local

**Trạng thái local ngày 01/12/2026.** Nhóm xác nhận MySQL2610 ở cổng `3306` đã cấu hình cho `bluemoon_db`, Flyway và backend cổng `8080` đã khởi động thành công. Kiểm tra trực tiếp Health API trả `UP` cho ứng dụng và cơ sở dữ liệu. Nếu môi trường đã sẵn sàng, dùng các bước bên dưới để tham chiếu cấu hình.

Kiểm tra service và cổng trong PowerShell.

```powershell
Get-Service MySQL2610
netstat -ano | Select-String ':3306\s'
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u root -p
```

Nhập mật khẩu quản trị tại dấu nhắc trong terminal của bạn. Trong MySQL, chạy các câu lệnh dưới đây trên schema dành riêng cho BlueMoon. Nếu đã có `bluemoon_db` chứa dữ liệu, kiểm tra nội dung trước khi dùng. Flyway sẽ từ chối schema có sẵn bảng nhưng thiếu lịch sử migration.

```sql
SELECT VERSION(), @@port;
CREATE DATABASE IF NOT EXISTS bluemoon_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'bluemoon_app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'bluemoon_migrate'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE ON bluemoon_db.* TO 'bluemoon_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, CREATE VIEW
  ON bluemoon_db.* TO 'bluemoon_migrate'@'localhost';
```

Mỗi lệnh `CREATE USER` trả mật khẩu mới trong terminal. Lưu vào trình quản lý mật khẩu và nhập khi chạy backend. Tài khoản ứng dụng chỉ có quyền đọc/ghi trên schema BlueMoon. Tài khoản migration có thêm quyền DDL để chạy các migration hiện tại.

## Chạy backend

Trong terminal PowerShell từ thư mục gốc:

```powershell
Set-Location backend
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/bluemoon_db'
$env:DB_USERNAME = 'bluemoon_app'
$env:DB_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu MySQL ứng dụng' -AsSecureString)).Password
$env:DB_MIGRATION_USERNAME = 'bluemoon_migrate'
$env:DB_MIGRATION_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu MySQL migration' -AsSecureString)).Password
.\mvnw.cmd spring-boot:run
```

Để tạo quản trị viên đầu tiên, đặt các biến sau **trước lần khởi động đầu tiên cần tài khoản**. Dùng tên 3–120 ký tự ASCII gồm chữ, số, dấu chấm, gạch ngang hoặc gạch dưới và mật khẩu tối thiểu 8 ký tự, tối đa 72 byte UTF-8. Ứng dụng lưu mật khẩu đã băm. Dừng backend bằng Ctrl+C và xóa các biến bootstrap trước khi khởi động lại bình thường. Màn quản lý chỉ cấp tài khoản CASHIER.

```powershell
$env:BLUEMOON_BOOTSTRAP_ADMIN = 'true'
$env:BLUEMOON_ADMIN_LOGIN = Read-Host 'Tên quản trị viên đầu tiên'
$env:BLUEMOON_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', (Read-Host 'Mật khẩu quản trị viên' -AsSecureString)).Password
.\mvnw.cmd spring-boot:run
# Sau khi dừng tiến trình
Remove-Item Env:BLUEMOON_BOOTSTRAP_ADMIN, Env:BLUEMOON_ADMIN_LOGIN, Env:BLUEMOON_ADMIN_PASSWORD
```

Khi chạy qua HTTPS, đặt `SESSION_COOKIE_SECURE=true`. Đóng terminal sau phiên phát triển để giải phóng các biến chứa mật khẩu.

## Chạy frontend

Mở terminal thứ hai từ thư mục gốc.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Website tại [127.0.0.1:5173](http://127.0.0.1:5173/). API trạng thái qua [proxy frontend](http://127.0.0.1:5173/api/v1/health) hoặc [trực tiếp](http://127.0.0.1:8080/api/v1/health). Khi sẵn sàng, API trả HTTP 200 với `{"status":"UP","database":"UP"}`.

Build bằng `.\mvnw.cmd clean package` trong `backend/` và `npm.cmd run build` trong `frontend/`. Xác minh Flyway trong MySQL bằng `SELECT version, success FROM bluemoon_db.flyway_schema_history ORDER BY installed_rank;`.

## Nâng cấp dữ liệu BRS

Trước khi nâng cấp schema hiện dùng, dừng bản cũ, sao lưu và kiểm tra phục hồi vào schema riêng. Flyway giữ nguyên V1–V5 và chạy tiếp V6–V11. Xem [dữ liệu cũ và cách phục hồi](docs/DATABASE.md) để đối chiếu khoản đã lập, tổng tiền, căn cần rà soát và quỹ thiếu thông tin trước khi chuyển sang bản mới.

## Kiểm thử BRS

Dùng schema hoặc instance MySQL cô lập với tài khoản quản trị kiểm thử. Đặt `SMOKE_ADMIN_LOGIN` và `SMOKE_ADMIN_PASSWORD` cho tiến trình chạy. Chạy từ thư mục gốc sau khi backend sẵn sàng. Các bộ kiểm thử ghi dữ liệu mẫu vào schema này.

```powershell
python tests/brs_housing_accounts_smoke.py --base http://127.0.0.1:8080
python tests/brs_billing_smoke.py http://127.0.0.1:8080
python tests/brs_payments_campaigns_smoke.py --base http://127.0.0.1:8080
python tests/brs_history_reporting_smoke.py http://127.0.0.1:8080
python tests/p01_residency_smoke.py http://127.0.0.1:8080
```

Smoke P0.2 cần một schema sạch riêng vì tạo dữ liệu mẫu cố định. Chạy `python tests/p02_billing_smoke.py http://127.0.0.1:8080` rồi `node tests/p02_billing_ui_smoke.mjs http://127.0.0.1:5173` trên cùng schema. Kiểm tra nâng cấp theo hướng dẫn V10 trong [mô hình cơ sở dữ liệu](docs/DATABASE.md).

Kiểm thử T26 cần tùy chọn `--mysql`, `--db-port`, `--db-user`, `--db-name` của script thu và biến `MYSQL_PWD` để dựng quỹ hết hạn trong schema thử. Các script Sprint 1–3 cũ là bài kiểm tra của bản trước BRS và giữ để đối chiếu lịch sử.

Kiểm thử giao diện dùng Chromium qua Playwright có sẵn trên máy kiểm thử. Đặt `PLAYWRIGHT_MODULE` trỏ đến module Playwright nếu cài bên ngoài repo, và `BROWSER_EXECUTABLE` nếu dùng trình duyệt hệ thống. Chạy `node tests/brs_ui_smoke.mjs http://127.0.0.1:5173` sau các smoke API. Dùng thêm `node tests/p01_residency_ui_smoke.mjs http://127.0.0.1:5173` để kiểm thử quản lý hộ và biến động cư trú. Khi backend đang chạy bằng JAR trong `target/`, build bản kiểm thử ở bản sao workspace để tránh khóa JAR trên Windows.

Smoke P0.3 dùng schema thử riêng. Chạy `python tests/p03_payment_smoke.py --base http://127.0.0.1:5173` và `node tests/p03_payment_ui_smoke.mjs http://127.0.0.1:5173`. Để thử rollback sau lệnh chèn thanh toán, truyền thêm `--mysql`, `--db-name`, `--db-port`, `--db-user` và đặt `MYSQL_PWD`. Chỉ dùng schema thử có tiền tố `p03_`.

## Thu phí và sao lưu

Thủ quỹ dùng **Khoản phải thu** để ghi nhận đúng một khoản và **Đóng góp** để ghi nhận đúng một quỹ mỗi lần. Hai vai trò xem **Giao dịch thu** và xuất CSV. Thủ quỹ xem/in lại từng phiếu tại chi tiết giao dịch. Kỳ đã chốt giữ nguyên các khoản và vẫn nhận tiền nợ.

Để thử backup/restore, dùng một MySQL cô lập và schema đích đã tạo, rỗng, có tên chứa hậu tố `_restore`. Dùng MySQL login path tại máy bằng `mysql_config_editor`, hoặc cấu hình mật khẩu môi trường khi chạy kiểm thử cô lập. Giữ dump và nhật ký trong thư mục riêng ngoài Git.

```powershell
$dump = .\scripts\Backup-BlueMoon.ps1 -Username bluemoon_backup -LoginPath bluemoon_backup -Destination .local/backups
.\scripts\Restore-BlueMoonTest.ps1 -Database bluemoon_restore -Dump $dump -Username bluemoon_restore -LoginPath bluemoon_restore
```

Đặt lịch tác vụ Windows gọi script backup sau khi nhóm chốt lịch và vị trí lưu. Xem `backup-results.jsonl` để kiểm tra trạng thái từng lần. Tài khoản backup cần đọc schema nguồn và quyền phù hợp với các đối tượng thực tế, tài khoản restore chỉ có quyền trên schema kiểm thử.

## Phát triển trên nhánh riêng

```powershell
git switch main
git pull --ff-only origin main
git switch -c feat/ten-chuc-nang
git var GIT_AUTHOR_IDENT
```

Kiểm tra tên và email tác giả trước khi commit. Nếu cần, đặt bằng `git config --local user.name` và `git config --local user.email` trong bản sao của bạn. Sau khi build và kiểm thử, dùng `git status`, `git diff`, stage các file liên quan, rồi commit theo Conventional Commits và push.

```powershell
git add -- path/to/file
git diff --cached --check
git commit -m "feat: describe the actual change"
git push -u origin HEAD
```

Trên GitHub, mở Pull Request từ nhánh vừa push về `main`. Đính kèm phạm vi, User Story và bằng chứng kiểm thử. Khi tích hợp, giữ các commit gốc và xác minh SHA. Không force push hoặc đưa bí mật và dữ liệu kiểm thử lên GitHub.

## Tài liệu

- [Yêu cầu và truy vết](docs/REQUIREMENTS.md)
- [Kiến trúc và mã mẫu](docs/ARCHITECTURE.md)
- [Cơ sở dữ liệu](docs/DATABASE.md) và [API](docs/API.md)
- [Kế hoạch](docs/IMPLEMENTATION_PLAN.md), [tiến độ](docs/PROGRESS.md) và [quyết định](docs/DECISIONS.md)

Giữ PDF, Excel gốc, template, thông tin sinh viên ngoài hồ sơ cần thiết và cấu hình bí mật ở máy cá nhân. Dùng `docs/private/` cho tài liệu nội bộ cần loại khỏi Git.
