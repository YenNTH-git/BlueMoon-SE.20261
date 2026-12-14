# Báo cáo kiểm thử Smart Database (V12–V17)

> Báo cáo lịch sử, ghi kết quả ngày 08/12/2026 trên V17 với 3 tòa. Từ V22 chỉ còn tòa A. Kết quả kiểm thử V18–V23 nằm ở [tiến độ](PROGRESS.md).

Ngày chạy: 08/12/2026. Nhánh `feat/smart-database`. Người thực hiện: Ngô Uyên (`ogneyu`). Báo cáo chỉ ghi những gì đã chạy thật. Các mục chưa kiểm thử được liệt kê ở mục 9.

## 1. Môi trường

- MySQL Community Server 8.0.46 **cô lập**, khởi tạo bằng `--initialize-insecure` trong thư mục tạm, chạy tại cổng 33341, binary log bật mặc định. Không dùng MySQL 3306 và không dùng schema cá nhân của thành viên.
- Mỗi kịch bản dùng một schema riêng, với tài khoản ứng dụng và tài khoản migration do `scripts/Setup-BlueMoonMySql.ps1` sinh ra (đã thêm quyền `TRIGGER`). Các schema gồm `smart_fresh`, `smart_upgrade`, `smart_seed`, `smart_demo`, `p03_smart`, `p02_smart`.
- Backend là jar build bằng `.\mvnw.cmd -DskipTests package`, chạy bằng Java 26 và **không sửa code Java**. Flyway chạy bằng tài khoản migration. Hibernate `ddl-auto=validate`.
- Kiểm thử DB dùng `tests/smart_db_smoke.py` qua mysql CLI. Hồi quy API dùng các smoke có sẵn trong `tests/`.

## 2. Flyway trên database mới

| Bước | Kết quả |
| --- | --- |
| Flyway V1 → V17 trên `smart_fresh` rỗng | Đạt. "Successfully applied 17 migrations … now at version v17" |
| Hibernate validate, khởi động backend, bootstrap ADMIN | Đạt. "Started BlueMoonApplication", tài khoản ADMIN được tạo |
| Đối tượng tạo ra | 19 trigger và 14 view (2 view cũ và 12 view mới) |
| Tài khoản migration không có SUPER, `log_bin_trust_function_creators=0` | V12 không tạo được trigger, lỗi 1419. Sau khi chạy SQL cấp quyền mới (`SET PERSIST … = 1`), migration đạt. Đã ghi vào hướng dẫn nâng cấp |

## 3. Nâng cấp V11 → V17 trên dữ liệu có sẵn

Schema `smart_upgrade` dừng Flyway ở V11 (`spring.flyway.target=11`). Sau đó nạp seed demo cũ (V11: 24 căn, 56 nhân khẩu, 92 giao dịch), thêm một căn legacy không có mã tòa (`LEGACY 7`) và một bút toán đảo lịch sử. Tiếp theo chụp số liệu đối chiếu và chạy backend để Flyway áp dụng V12–V17.

| Chỉ số | Trước (V11) | Sau (V17) |
| --- | --- | --- |
| accounts / apartments / households / residents / events | 4 / 25 / 21 / 56 / 9 | Giống hệt |
| charges (số dòng, tổng tiền) | 118, 43.842.500 | Giống hệt |
| payments (số dòng, tổng tiền) / payment_operations / reversals | 92, 30.794.100 / 92 / 1 | Giống hệt |
| Số dư bắt buộc (`mandatory_charge_debt`) | 22.808.400 | Giống hệt |
| Đã thu hiệu lực | 21.034.100 | Giống hệt |
| receipt_code khác nhau / chủ hộ | 92 / 20 | Giống hệt |

`diff` hai file số liệu không có khác biệt. Kiểm tra thêm sau nâng cấp:

- Tòa A (12 căn), tòa B (12 căn), `LEGACY 7` thuộc `UNASSIGNED` (không hoạt động). Không có căn nào thiếu tòa.
- Mã ngắn được backfill theo tháng Việt Nam, ví dụ `DG2608-0001` cho giao dịch 03/08/2026. Bộ đếm khớp số lớn nhất của từng tháng.
- Quan hệ sau nâng cấp: HEAD 20, TENANT 2, UNKNOWN 34. Không có quan hệ nào bị suy đoán.
- Các view khớp nguồn V10: `apartment_profiles` và `building_period_debt` cho số dư 22.808.400 và đã thu 21.034.100. `monthly_collection_summary` cho thực thu bắt buộc 21.034.100, đã đảo 560.000, đóng góp 9.200.000. Tổng 30.794.100 khớp tổng giao dịch.

## 4. Kiểm thử database tự động (`tests/smart_db_smoke.py`)

Kết quả: **13/13 đạt** trên `smart_fresh`, chạy hai lần liên tiếp để kiểm tra khả năng chạy lặp. Bộ kiểm thử cũng đạt 13/13 trên `smart_seed` sau khi nạp seed mới.

| Mã | Nội dung | Kết quả |
| --- | --- | --- |
| T01 | Flyway ở V17, không có migration lỗi, ≥19 trigger, 14 view đọc được | Đạt |
| T02 | Căn tạo theo `tower` tự gắn tòa; căn tạo theo `building_id` tự có `tower`; sửa `tower` bị chặn; đổi tòa cập nhật `tower`; thiếu tòa bị chặn; không xóa được tòa còn căn | Đạt |
| T03 | Trigger duyệt: tài khoản CASHIER ACTIVE, hash `{bcrypt}`, `created_by` là ADMIN, hash bị xóa khỏi yêu cầu, phân công tòa từ hôm nay, audit `APPROVE_CASHIER_REGISTRATION` và `CREATE_CASHIER` | Đạt |
| T04 | Duyệt lại, đổi sang từ chối và xóa yêu cầu đã duyệt đều bị chặn; số tài khoản, phân công và audit không đổi | Đạt |
| T05 | Từ chối không có lý do bị chặn. Từ chối hợp lệ không tạo tài khoản và chỉ thêm một dòng audit. Không mở lại được | Đạt |
| T06 | Tên đăng nhập bị chiếm sau khi gửi: duyệt bị rollback toàn bộ, yêu cầu vẫn PENDING. Hash thiếu, plaintext hoặc thiếu tiền tố `{bcrypt}` bị chặn. CASHIER hoặc ADMIN bị khóa không duyệt được. Người duyệt trùng liên hệ (tự duyệt) bị chặn, ADMIN khác duyệt được. Tòa ngừng hoạt động bị chặn. Không tạo được yêu cầu ở trạng thái APPROVED, không gán `account_id` thủ công, không có hai yêu cầu chờ cùng login | Đạt |
| T07 | **Duyệt đồng thời:** 4 phiên do 2 ADMIN cùng duyệt một yêu cầu. Đúng 1 phiên thành công, 3 phiên nhận `REGISTRATION_ALREADY_REVIEWED`; có 1 tài khoản, 1 phân công và 1 audit | Đạt |
| T08 | Phân công: một thủ quỹ hai tòa, một tòa nhiều thủ quỹ. Chồng lấn (mở hoặc có hạn) bị chặn. Phân công ADMIN, tòa ngừng hoạt động hoặc người phân công không phải ADMIN bị chặn. Kết thúc phân công cần ADMIN, `ended_at` tự điền. Không mở lại, không đổi tòa, không xóa. View phạm vi bỏ phân công đã kết thúc và thủ quỹ bị khóa | Đạt |
| T09 | Quan hệ: mặc định UNKNOWN; giá trị lạ và thiếu neo bị CHECK chặn; hai chủ hộ bị chặn (`uq_residents_current_head`). **Đổi chủ hộ** theo đúng thao tác của `HouseholdService`: chủ hộ mới thành HEAD, chủ hộ cũ thành NEEDS_REVIEW, người thuê giữ TENANT. Ghi lại quan hệ thì hết NEEDS_REVIEW. Chủ hộ thuộc hộ khác bị FK chặn | Đạt |
| T10 | **Công nợ:** 3 căn cùng kỳ cho kết quả UNPAID (một giao dịch đã bị đảo), PARTIAL 40.000/100.000 và PAID qua hai lần thu. Tòa: 3 căn, phải thu 300.000, đã thu 140.000, còn nợ 160.000, mỗi trạng thái 1 căn. Hồ sơ căn và sổ giao dịch (đã đảo) khớp | Đạt |
| T11 | Xóa khoản đã thu, sửa đơn giá đã dùng, đổi `nature` loại phí đã dùng, xóa loại phí và đơn giá âm đều bị chặn. Sau khi chốt kỳ: sửa khoản, mở lại kỳ, xóa kỳ và thêm khoản đều bị chặn. Vẫn thu tiền được trên kỳ đã chốt | Đạt |
| T12 | **Mã ngắn:** giao dịch 17:30 UTC ngày 30/11 vào tháng 12 (giờ Việt Nam), 16:59:59 UTC vào tháng 11. PT và DG đánh số riêng. Đổi mã hoặc số tiền bị chặn; đổi người nộp vẫn giữ mã. Xóa giao dịch hoặc bút toán đảo bị chặn; client tự gửi mã bị chặn. Giao dịch rollback không tiêu số. Sau 9999 là `-10000`. **24 giao dịch đồng thời** (12 luồng) nhận đủ `0001`–`0024`, không trùng, không hở số | Đạt |
| T13 | Không có dòng mồ côi trên 37 khóa ngoại (kể cả FK ghép V5, V11). Mọi căn có tòa, mọi giao dịch có mã. Chủ hộ thuộc đúng hộ. Tối đa một HEAD mỗi hộ | Đạt |

## 5. Hồi quy chức năng P0 qua API (backend không sửa, schema V17)

| Bộ kiểm thử | Schema | Kết quả |
| --- | --- | --- |
| `p01_residency_smoke.py` (P0.1) | p03_smart | Đạt |
| `p02_billing_smoke.py` (P0.2) | p02_smart (sạch) | Đạt. Trên schema dùng chung sau P0.1 thì assert số khoản phát sinh (=6) lỗi, vì kết quả phụ thuộc số căn và phí có sẵn. Chạy lại riêng trên schema sạch thì đạt |
| `p03_payment_smoke.py --mysql` (P0.3: đồng thời, phục hồi, rollback bằng trigger lỗi audit) | p03_smart | Đạt |
| `p04_accounts_smoke.py` (P0.4) | p02_smart | Đạt |
| `brs_housing_accounts`, `brs_billing`, `brs_payments_campaigns`, `brs_history_reporting` | p03_smart | Đạt cả 4 |

Trong các bộ trên, giao dịch ghi qua API thật nhận mã `PT2612-0001…` và căn tạo qua API (`DEMO-1203`) tự gắn tòa `DEMO`.

## 6. Seed dữ liệu demo

Seed được nạp trên schema `smart_demo` V17 rỗng theo đúng quy trình trong tài liệu.

| Kịch bản | Kết quả |
| --- | --- |
| Thiếu `@bluemoon_demo_confirm` hoặc xác nhận sai schema | Bị từ chối: "Seed aborted: run USE <demo schema>…" |
| Thiếu hash mật khẩu demo trên schema rỗng | Bị từ chối với thông báo hướng dẫn chạy script sinh hash |
| Chạy lại trên schema đã có dữ liệu | Bị từ chối, số giao dịch không đổi |
| Nạp thành công | 3 tòa, 72 căn (63 có người, 8 trống, 1 cần rà soát), 65 hộ (2 đã kết thúc), 190 nhân khẩu, 209 sự kiện, 378 khoản phải thu, 341 giao dịch (259 PT, 82 DG), 1 bút toán đảo, 6 phân công, yêu cầu đăng ký 1/2/1 |
| Công nợ | 10/2026: phải thu 29.137.050, đã thu 23.367.300 (48 căn đủ, 7 một phần, 8 chưa thu). 11/2026: 31.674.500 / 15.924.500 (16 / 23 / 24). 12/2026: 31.674.500 / 12.866.500 (16 / 16 / 31) |
| Đăng nhập thật qua backend bằng mật khẩu demo | Đạt cho ADMIN bootstrap, `bqt.thanh`, `thuquy.lan`, `thuquy.hoa` và `thuquy.son` (tài khoản tạo qua trigger). `thuquy.cu` (LOCKED) nhận 401 |
| API đọc bằng ADMIN | `/apartments` 72, `/transactions` 341, `/billing-periods` 3, `/campaigns` 3, `/accounts` 5, `/dashboard` đều 200 |
| Thu tiền qua API bằng `thuquy.lan` | 201, mã `PT2612-0065`. Gửi lại cùng UUID trả 200, không tạo mã mới |
| `reset-demo-passwords.sql` | Từ chối schema không có dấu `DEMO_SEED` và từ chối khi thiếu hash. Trên schema demo, đặt lại 7 tài khoản, `thuquy.cu` vẫn LOCKED, ghi audit `RESET_DEMO_PASSWORDS` |

## 7. Index và kế hoạch thực thi (EXPLAIN trên seed)

| Truy vấn | Kế hoạch |
| --- | --- |
| Kiểm tra phạm vi thủ quỹ–căn | `apartments` const (PRIMARY) + phân công ref `uq_cba_open`, 1 dòng |
| Tra theo `short_code` | const `uq_payments_short_code` |
| Giao dịch theo thủ quỹ và thời gian | range `idx_payments_recorder_time`, covering index |
| Căn theo tòa, sắp tầng và mã | ref `idx_apartments_building_floor`, covering index |
| Hàng chờ đăng ký | ref `idx_crr_status_submitted`, covering index |
| Nhân khẩu và quan hệ theo hộ | `households` const + ref `idx_resident_household_name` |
| `apartment_profiles` / `building_period_debt` / `payment_ledger` toàn bảng | 32 ms / 16 ms / 9 ms. Các view tổng hợp vật chất hóa bảng dẫn xuất. Chấp nhận được ở quy mô demo; với dữ liệu lớn nên lọc từ bảng nguồn |

## 8. Lỗi phát hiện và đã sửa trong quá trình kiểm thử

- Backend dùng `DelegatingPasswordEncoder` nên hash lưu dạng `{bcrypt}$2a$...`. Kiểm tra hash trong V13 ban đầu không có tiền tố này. Đã sửa trước khi commit V13 và có ca kiểm thử chặn hash thiếu tiền tố.
- MySQL không cho mở một bảng TEMPORARY hai lần trong một câu lệnh. Đã tách khối `UNION ALL` của seed thành ba câu INSERT.
- Biến người dùng chưa gán là NULL kiểu binary, khiến `REGEXP_LIKE` báo lỗi charset thay vì thông báo hướng dẫn. Đã chuyển sang utf8mb4 trong seed và script reset.
- Năm thử trong bộ kiểm thử ban đầu vượt giới hạn `TIMESTAMP` (2038) của `payments.received_at`. Đã chuyển sang năm 2027–2037 và ghi nhận đây là giới hạn có sẵn của schema.

## 9. Chưa kiểm thử hoặc còn mở

- Chưa chạy trên MySQL 26.10 và chưa nâng cấp schema `bluemoon_db` của bất kỳ thành viên nào.
- Chưa kiểm thử giao diện. Frontend không đổi, nhưng UI chưa hiển thị mã ngắn, tòa, quan hệ hay đăng ký.
- Phân quyền theo tòa ở backend chưa triển khai, nên chưa có kiểm thử API cho phạm vi CASHIER. Kiểm thử hiện tại dừng ở mức view và truy vấn.
- Chưa đo trên dữ liệu lớn hơn seed (hàng nghìn căn).
- Chưa thử backup/restore schema V17 bằng `scripts/Backup-BlueMoon.ps1` và `Restore-BlueMoonTest.ps1`. Cần kiểm tra rằng dump giữ trigger và DEFINER khi phục hồi sang server khác.

## 10. Cách chạy lại

```powershell
# 1. Schema thử riêng (ví dụ smart_test) và tài khoản theo Setup script; chạy backend một lần với bootstrap ADMIN.
# 2. Sinh hash mật khẩu thử và chạy bộ kiểm thử bằng tài khoản quản trị MySQL của instance kiểm thử.
$env:BLUEMOON_DEMO_PASSWORD = '<mật khẩu thử>'
.\scripts\New-BlueMoonDemoPasswordSql.ps1 | Set-Content $env:TEMP\demo-hash.sql -Encoding ascii
$env:MYSQL_PWD = '<mật khẩu root của instance kiểm thử>'
python tests\smart_db_smoke.py --mysql 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' `
  --port <cổng kiểm thử> --user root --db smart_test --hash-file $env:TEMP\demo-hash.sql
```

Script từ chối mọi schema không bắt đầu bằng `smart_` hoặc `test_`.
