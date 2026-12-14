# BlueMoon

Website quản lý chung cư của nhóm 23, Đại học Bách khoa Hà Nội. Bản BRS 2.0 dùng React, Spring Boot và MySQL. Quản trị viên quản lý cư trú, đăng ký xe, giá phí, kỳ thu, quỹ, tài khoản thủ quỹ và tài khoản chủ hộ. Thủ quỹ ghi từng lần thu, nhập khoản thu hộ điện, nước, internet, tra cứu lịch sử và in phiếu. Chủ hộ (role USER) xem căn, khoản phải đóng, giao dịch và gửi yêu cầu nhân khẩu hoặc phản ánh. Dữ liệu tòa A theo đề: khu đất 450 m², 30 tầng. Dashboard và báo cáo dùng dữ liệu lưu trong MySQL. Xem [đối chiếu BRS](docs/BRS_GAPS.md).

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

Trong Windows PowerShell 5.1, đọc tài liệu tiếng Việt bằng `Get-Content README.md -Encoding UTF8`.

## Chạy nhanh

Yêu cầu: JDK 17+, Node.js, MySQL Server 8 đang chạy ở `127.0.0.1:3306`. Chạy từ thư mục gốc repo trong PowerShell.

**Dựng demo mới**:

```powershell
.\scripts\New-BlueMoonDemo.ps1      # hỏi mật khẩu root MySQL và mật khẩu demo
```

Script tạo schema riêng `bluemoon_demo` cùng hai tài khoản MySQL có mật khẩu ngẫu nhiên, chạy Flyway, tạo ADMIN `admin`, nạp dữ liệu hư cấu (tòa A theo đề: khu đất 450 m², 30 tầng gồm tầng 1 kiot, 4 tầng đế, 24 tầng nhà ở và 1 tầng penthouse; 73 căn có hộ trên tầng nhà ở và penthouse, 350 phiếu) rồi mở trình duyệt. Mọi tài khoản web dùng mật khẩu demo vừa nhập. Script không đụng vào `bluemoon_db`. Thêm `-Recreate` để dựng lại demo từ đầu.

**Hằng ngày:**

```powershell
.\scripts\Start-BlueMoon.ps1 -Profile demo   # bật backend + frontend, chờ sẵn sàng, mở web
.\scripts\Stop-BlueMoon.ps1 -Profile demo    # tắt
```

**Schema Smart V23 đã có dữ liệu**. Chạy các lệnh sau từ thư mục gốc, chọn mặc định `127.0.0.1:3306/bluemoon_smart_demo`, `smart_app`, `smart_migrate`, backend 8080 và frontend 5173. Nhập mật khẩu của hai tài khoản MySQL qua dấu nhắc ẩn. Dùng tài khoản web ADMIN hoặc CASHIER đã có trong demo. Seed không tạo tài khoản USER, ADMIN cấp ở mục **Tài khoản chủ hộ**.

```powershell
.\scripts\Start-BlueMoon.ps1 -Profile smart   # lần đầu hỏi mật khẩu và lưu cấu hình bằng DPAPI
.\scripts\Stop-BlueMoon.ps1 -Profile smart
```

Hồ sơ `smart` kiểm tra Flyway V23 đã thành công và khởi động với Flyway tắt. Với schema cũ hơn V23, sao lưu và khởi động backend một lần với Flyway bật trước khi chạy hồ sơ `smart`. Để chỉ nhập lại cấu hình mà chưa khởi động, dùng `.\scripts\Start-BlueMoon.ps1 -Profile smart -ConfigureOnly`.

**Với database của bạn** (`bluemoon_db`, đã tạo bằng mục Chuẩn bị MySQL local): chạy `.\scripts\Start-BlueMoon.ps1`. Lần đầu script hỏi schema, hai tài khoản MySQL và cổng. Lần đầu trên schema trống thì thêm `-BootstrapAdmin` để tạo ADMIN.

Thông tin kết nối được lưu trong `.local\`. Thư mục này nằm ngoài Git, và mật khẩu được Windows DPAPI mã hóa theo tài khoản người dùng. Log nằm ở `.local\logs\`. Muốn nhập lại thông tin kết nối thì thêm `-Setup`. `-Force` chỉ khởi động lại tiến trình do launcher ghi nhận cho cùng hồ sơ. Khi cổng thuộc tiến trình khác, chọn cổng khác hoặc dừng tiến trình đó riêng.

Các mục bên dưới mô tả cách chạy từng phần thủ công.

## Môi trường

JDK 17, Maven Wrapper 3.9.9, Node.js 24, npm 11 và MySQL local. Backend mặc định nghe `127.0.0.1:8080`. Frontend Vite proxy `/api` đến backend và giữ cookie cùng origin.

## Chuẩn bị MySQL local

Kiểm tra tên service, cổng và đăng nhập quản trị. Ví dụ dưới đây dùng TCP cổng 3306.

```powershell
Get-Service '*MySQL*'
netstat -ano | Select-String ':3306\s'
mysql --protocol=TCP -h 127.0.0.1 -P 3306 -u root -p
```

Mở PowerShell từ thư mục gốc và tạo SQL thiết lập. Dán SQL vào phiên MySQL quản trị đã mở. Chạy tùy chọn `-GrantsOnly` nếu schema và hai tài khoản đã tồn tại, chẳng hạn khi cần bổ sung quyền cho V9.

```powershell
.\scripts\Setup-BlueMoonMySql.ps1
# Cho schema và tài khoản đã có
.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly
```

Mỗi tài khoản mới nhận mật khẩu ngẫu nhiên trong terminal. Lưu vào trình quản lý mật khẩu. Tài khoản ứng dụng chỉ có quyền đọc/ghi trên schema BlueMoon, gồm đọc các view. Tài khoản Flyway có quyền thay đổi schema, gồm `CREATE VIEW` và `SHOW VIEW`. Xem [cách xử lý lỗi 1045, 1142 và Flyway](docs/DATABASE.md).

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

Spring Boot chạy Flyway khi khởi động trước khi kiểm tra schema Hibernate. Với lỗi thiếu `DB_PASSWORD`, đặt đủ năm biến `DB_*` trong chính terminal chạy backend. Nếu đổi schema hoặc cổng, cập nhật cùng giá trị trong `DB_URL`. Xác nhận đăng nhập bằng Admin đã bootstrap và kiểm tra Dashboard mở thành công.

## Dữ liệu giả lập cho demo

Cách nhanh nhất là `.\scripts\New-BlueMoonDemo.ps1` ở mục [Chạy nhanh](#chạy-nhanh). Muốn nạp thủ công vào một schema demo V23 rỗng đã có ADMIN, làm theo [README_DATABASE](docs/README_DATABASE.md#bước-5-nạp-dữ-liệu-demo-tùy-chọn). Nội dung dữ liệu và các lớp bảo vệ chống chạy nhầm được mô tả ở [thiết kế database](docs/SMART_DATABASE_DESIGN.md#11-dữ-liệu-demo). Chỉ dùng cho schema demo, không chạy trên dữ liệu thật.

**Dữ liệu mẫu gửi xe.** Sau khi demo đã có dữ liệu nền và backend đã áp dụng V18, mở MySQL từ thư mục gốc repo bằng `mysql --default-character-set=utf8mb4 -h 127.0.0.1 -u root -p bluemoon_demo`. Trong dấu nhắc MySQL chạy:

```sql
SET @bluemoon_vehicle_demo_confirm = 'bluemoon_demo';
SOURCE scripts/seed-vehicle-demo.sql;
```

Với tên schema demo khác, thay tên ở cả hai chỗ chọn và xác nhận schema. Script thêm 6 xe cho hai hộ và tạo một kỳ nháp mới, ban đầu gồm các khoản phí xe. Dùng cột `demo_month` và `apartment_code` trong kết quả để lọc trên web. Có thể dùng **Phát sinh khoản còn thiếu** để bổ sung các phí khác. Chạy lại script không tạo bản ghi trùng.

## Nâng cấp dữ liệu BRS

Trước khi nâng cấp schema hiện dùng, dừng bản cũ, sao lưu và kiểm tra phục hồi vào schema riêng. Flyway giữ nguyên các migration đã áp dụng và chạy tiếp các bản còn thiếu tới V23. V22 gộp mọi căn về tòa A và đổi mã căn cần thiết, V23 chặn căn mới làm một tầng vượt 450 m². Xem [dữ liệu cũ và cách phục hồi](docs/DATABASE.md) để đối chiếu khoản đã lập, tổng tiền, căn cần rà soát và quỹ thiếu thông tin trước khi chuyển sang bản mới.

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

Smoke P0.4 dùng một schema thử mới có tiền tố `p04_`. Chạy `python tests/p04_accounts_smoke.py --base http://127.0.0.1:5173` rồi `node tests/p04_accounts_ui_smoke.mjs http://127.0.0.1:5173`. Có thể truyền nhóm tùy chọn MySQL như P0.3 để đối chiếu audit.

## Thu phí và sao lưu

ADMIN dùng mục **Đăng ký xe** để thêm xe cho căn đang có chủ hộ. Sau migration V18, **Danh mục và biểu phí** có phí ô tô 1.200.000 đồng/xe/tháng và phí xe máy 70.000 đồng/xe/tháng. Kỳ thu mới tính từng loại theo số xe đã đăng ký của hộ. Để chạy smoke US25 trên schema riêng, dùng `python tests/vehicle_parking_smoke.py http://127.0.0.1:18218` với biến môi trường kiểm thử như trên.

### Thu hộ điện, nước, internet

Sau khi backend áp dụng V19, ADMIN lập kỳ thu như thường lệ. CASHIER vào **Khoản phải thu → Thêm khoản thu hộ**, nhập mã căn đang có hộ, tháng của kỳ chưa chốt, loại dịch vụ và số tiền nguyên đồng trên thông báo của nhà cung cấp. Mỗi căn có tối đa một khoản mỗi loại trong kỳ. Khi lưu, khoản xuất hiện trong danh sách để thủ quỹ **Thu tiền** và in phiếu theo luồng hiện có. Khoản còn nợ vẫn thu được sau khi chốt kỳ. ADMIN xem khoản thu hộ trong công nợ.

V19 tạo ba loại phí, chỉ phát sinh khoản phải thu khi CASHIER nhập thông báo. Chạy smoke US26 trên schema riêng bằng `python tests/utility_collections_smoke.py http://127.0.0.1:18221` với biến môi trường kiểm thử như trên.

### Cổng chủ hộ

Sau khi backend áp dụng V20, vào **Tài khoản chủ hộ → Cấp tài khoản** bằng ADMIN. Nhập mã căn đang có chủ hộ, tên đăng nhập, tên hiển thị và mật khẩu ban đầu. Mỗi căn có một tài khoản USER. Tài khoản này vào **Căn hộ**, **Hộ gia đình**, **Khoản phải đóng**, **Giao dịch**, **Đóng góp**, **Phản ánh** và **Tài khoản cá nhân**.

ADMIN duyệt yêu cầu thêm người ở **Hộ gia đình và nhân khẩu → Chờ xác minh**, và xử lý phản ánh trong mục **Phản ánh**. Thử hai tài khoản trên schema riêng bằng `python tests/resident_portal_smoke.py http://127.0.0.1:18224` với biến môi trường kiểm thử như trên.

### Tòa A và diện tích căn

Từ V22 hệ thống chỉ có tòa A với tầng 1–30. Tầng 1 là kiot, tầng 2–5 là khối đế, tầng 6–29 là nhà ở và tầng 30 là penthouse. Khi ADMIN thêm hoặc sửa căn, diện tích mỗi căn tối đa 450 m² và tổng diện tích một tầng không vượt 450 m². Vượt mức thì máy chủ trả `FLOOR_AREA_EXCEEDS_SITE` kèm diện tích còn trống. Mã căn cũ trước V22 vẫn tra cứu được trong lịch sử giao dịch.

### Đăng ký thủ quỹ

Sau khi Flyway áp dụng V22, mở **Đăng ký thủ quỹ** từ màn đăng nhập. Người đăng ký nhập họ tên, tên đăng nhập, số điện thoại hoặc email và tự đặt mật khẩu. Tòa phụ trách tự mặc định là Tòa A. ADMIN mở **Quản lý thủ quỹ → Yêu cầu đăng ký** để duyệt hoặc nhập lý do từ chối. Khi được duyệt, thủ quỹ đăng nhập bằng mật khẩu đã đặt lúc gửi.

ADMIN vẫn có thể cấp tài khoản thủ quỹ trực tiếp từ tab **Tài khoản**. Với yêu cầu cũ chưa có mật khẩu do người đăng ký nhập, ADMIN từ chối và đề nghị người đó gửi yêu cầu mới. Chạy smoke trên schema riêng bằng `python tests/cashier_registration_smoke.py http://127.0.0.1:18226` với biến môi trường kiểm thử như trên.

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

Khi `main` thay đổi trong lúc làm việc, chạy `git fetch origin` và `git merge origin/main` trên nhánh của mình trước khi review. Kiểm tra lại hợp đồng API, route, migration và các AC bị ảnh hưởng. Xem [phân công bàn giao](docs/TEAM_ASSIGNMENT.md) để chọn nhánh và phạm vi phù hợp.

## Tài liệu

- [Yêu cầu và truy vết](docs/REQUIREMENTS.md)
- [Kiến trúc và mã mẫu](docs/ARCHITECTURE.md)
- [Tổng quan database và hướng dẫn chạy](docs/README_DATABASE.md)
- [Cơ sở dữ liệu](docs/DATABASE.md) và [API](docs/API.md)
- [Kế hoạch](docs/IMPLEMENTATION_PLAN.md), [tiến độ](docs/PROGRESS.md) và [quyết định](docs/DECISIONS.md)

Giữ PDF, Excel gốc, template, thông tin sinh viên ngoài hồ sơ cần thiết và cấu hình bí mật ở máy cá nhân. Dùng `docs/private/` cho tài liệu nội bộ cần loại khỏi Git.
