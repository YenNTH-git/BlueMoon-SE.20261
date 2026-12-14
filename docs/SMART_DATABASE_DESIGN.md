# Thiết kế Smart Database BlueMoon (V12–V23)

Tài liệu dành cho thành viên backend, frontend, QA và người review của nhóm 23. Phần chính mô tả các migration V12–V17 của nhánh `feat/smart-database`, gồm cơ chế hoạt động, ranh giới trách nhiệm giữa database và backend, cách nâng cấp và các giới hạn còn lại. Field, kiểu dữ liệu và payload dùng khi tích hợp nằm ở [SMART_DATA_CONTRACT.md](SMART_DATA_CONTRACT.md). Kết quả kiểm thử nằm ở [DATABASE_TEST_REPORT.md](DATABASE_TEST_REPORT.md).

Các migration V18–V23 được tóm tắt ở [mục 3](#3-danh-sách-migration) và [mục 4.6](#46-bảng-và-cột-v18v23). Quyết định và hướng dẫn nâng cấp từng bản nằm ở [DATABASE.md](DATABASE.md). Từ V22, BlueMoon chỉ còn tòa A, nên các ví dụ nhiều tòa ở mục 4, 7 và 11 là thiết kế và dữ liệu của giai đoạn V12–V17.

## 1. Phạm vi và nguyên tắc

- Kế thừa schema V1–V11 và giữ nguyên các migration đã phát hành. Mọi thay đổi nằm trong 6 migration mới.
- Ở giai đoạn V12–V17, **không sửa backend Java hay frontend.** Backend lúc đó chạy được trên V17 mà không cần sửa code: Hibernate `validate` đạt và toàn bộ smoke P0.1–P0.4 cùng BRS đều đạt. Các cột mới hoặc có giá trị mặc định, hoặc được trigger tự điền.
- Database chỉ hỗ trợ phạm vi dữ liệu và bảo vệ tính toàn vẹn. **Phân quyền theo tòa vẫn phải được kiểm tra trên từng API của backend.** Lọc ở frontend không phải là cơ chế bảo mật.
- Chỉ dùng trigger khi cần ghi nhiều bảng một cách nguyên tử hoặc khi cần chặn thao tác phá lịch sử. Số liệu tính được như số nhân khẩu, công nợ hay trạng thái thanh toán đều lấy từ view, không lưu trùng.
- Biểu phí DV/QL và mật khẩu demo chỉ có trong seed và công cụ demo, không nằm trong migration.

## 2. ERD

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

Chuỗi cư trú mới là **Buildings → Apartments → Households → Residents**. `apartments.tower` (V6) vẫn còn, là cột hiển thị được đồng bộ từ `buildings.code`.

## 3. Danh sách migration

| Phiên bản | File | Nội dung |
| --- | --- | --- |
| V12 | `V12__buildings.sql` | Bảng `buildings`, backfill từ `tower`, đưa căn legacy vào `UNASSIGNED`, `apartments.building_id NOT NULL` + FK + index, trigger đồng bộ `tower` |
| V13 | `V13__cashier_registration_and_building_scope.sql` | `cashier_registration_requests`, `cashier_building_assignments`, trigger duyệt cấp tài khoản và trigger quy tắc phân công |
| V14 | `V14__resident_relationships.sql` | Cột quan hệ với chủ hộ và neo chủ hộ, view `resident_relationships` |
| V15 | `V15__payment_short_codes.sql` | `payment_code_counters`, `payments.short_code`, backfill, trigger sinh mã, chặn sửa/xóa giao dịch |
| V16 | `V16__billing_history_guards.sql` | Trigger bảo toàn đơn giá đã dùng, kỳ đã chốt và khoản phải thu |
| V17 | `V17__smart_reporting_views.sql` | 11 view đọc cho hồ sơ căn, công nợ, sổ giao dịch, quỹ, phân công và phạm vi thủ quỹ |
| V18 | `V18__household_vehicles_and_parking_fees.sql` | Bảng `household_vehicles`, cách tính `PARKING_CAR`/`PARKING_MOTORBIKE`, `fee_rates.created_by` cho phép NULL |
| V19 | `V19__manual_utility_charges.sql` | Cách tính `UTILITY_MANUAL`, ba loại phí điện, nước, internet, `charges.fee_rate_id` cho phép NULL |
| V20 | `V20__resident_portal.sql` | Role USER, `resident_portal_accounts`, `resident_member_requests`, `resident_feedback` |
| V21 | `V21__cashier_registration_password.sql` | `cashier_registration_requests.pending_password_hash` lưu hash mật khẩu ứng viên tự đặt |
| V22 | `V22__single_building_a.sql` | Gộp về tòa A, tầng 1–30, đổi mã căn và lưu `apartment_code_history` |
| V23 | `V23__building_a_brief_figures.sql` | Số liệu tòa A theo đề, `apartments.floor_zone`, trigger giới hạn 450 m² mỗi tầng, view `building_floor_usage` |

## 4. Bảng mới và cột thay đổi

### 4.1. `buildings` (V12)

| Cột | Kiểu | Ràng buộc |
| --- | --- | --- |
| `id` | BIGINT PK | AUTO_INCREMENT |
| `code` | VARCHAR(16) | UNIQUE, `^[A-Z0-9]{1,16}$` |
| `name` | VARCHAR(150) | NOT NULL, không rỗng |
| `description` | VARCHAR(500) | NULL |
| `active` | BOOLEAN | mặc định TRUE |
| `created_at` | TIMESTAMP(6) | mặc định thời điểm tạo |

`apartments.building_id BIGINT NOT NULL`, FK tới `buildings`, index `(building_id, floor, code)`.

Khi nâng cấp, mỗi giá trị `tower` hợp lệ tạo một tòa `Tòa <code>`. Căn có `tower` NULL hoặc sai định dạng được gắn vào tòa `UNASSIGNED` ("Chưa xác định tòa", `active = FALSE`) để ADMIN chuyển sang tòa đúng. Hệ thống không suy đoán tòa từ chuỗi tự do.

### 4.2. `cashier_registration_requests` (V13)

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | BIGINT PK | |
| `full_name` | VARCHAR(150) | NOT NULL |
| `requested_login` | VARCHAR(120) | `^[A-Za-z0-9._-]{3,120}$`, giống quy tắc đăng nhập của backend |
| `phone`, `email` | VARCHAR(16) / VARCHAR(180) | Bắt buộc có ít nhất một |
| `requested_building_id` | BIGINT FK `buildings` | Tòa phải đang hoạt động khi gửi và khi duyệt |
| `note` | VARCHAR(500) | NULL |
| `submitted_at` | TIMESTAMP(6) | Mặc định thời điểm gửi, không sửa được |
| `status` | VARCHAR(16) | `PENDING`, `APPROVED`, `REJECTED` |
| `reviewed_by` | BIGINT FK `accounts` | ADMIN đang hoạt động thực hiện duyệt |
| `reviewed_at` | TIMESTAMP(6) | Trigger tự điền nếu bỏ trống |
| `rejection_reason` | VARCHAR(500) | Bắt buộc khi REJECTED |
| `approved_password_hash` | VARCHAR(255) | Chỉ dùng để chuyển giao: backend gửi kèm khi duyệt, trigger dùng xong thì xóa. CHECK bảo đảm cột luôn NULL sau mỗi câu lệnh |
| `account_id` | BIGINT FK `accounts`, UNIQUE | Do trigger sinh, client không được ghi |
| `pending_login` | Cột sinh STORED, UNIQUE | Hai yêu cầu đang chờ không thể cùng tên đăng nhập |

CHECK `chk_crr_review` ràng buộc trạng thái với các trường duyệt:

| status | reviewed_by/at | account_id | rejection_reason |
| --- | --- | --- | --- |
| PENDING | NULL | NULL | NULL |
| APPROVED | NOT NULL | NOT NULL | NULL |
| REJECTED | NOT NULL | NULL | NOT NULL |

### 4.3. `cashier_building_assignments` (V13)

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | BIGINT PK | |
| `cashier_id` | FK `accounts` | Chỉ nhận tài khoản CASHIER chưa xóa |
| `building_id` | FK `buildings` | Tòa phải đang hoạt động khi phân công |
| `starts_on`, `ends_on` | DATE | `ends_on` NULL nghĩa là còn hiệu lực. `ends_on >= starts_on` |
| `assigned_by`, `assigned_at` | FK `accounts`, TIMESTAMP(6) | ADMIN đang hoạt động |
| `ended_by`, `ended_at` | FK `accounts`, TIMESTAMP(6) | Bắt buộc cùng lúc với `ends_on` |
| `note` | VARCHAR(500) | |
| `registration_request_id` | FK `cashier_registration_requests` | Phân công sinh khi duyệt đăng ký |
| `open_marker` | Cột sinh: 1 khi `ends_on` NULL | `UNIQUE(cashier_id, building_id, open_marker)` |

Index `(cashier_id, ends_on, starts_on, building_id)` và `(building_id, ends_on, starts_on, cashier_id)` phục vụ kiểm tra phạm vi theo cả hai chiều.

### 4.4. Quan hệ nhân khẩu (V14, bảng `residents`)

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `relationship_to_head` | VARCHAR(16) NOT NULL, mặc định `UNKNOWN` | `HEAD, SPOUSE, CHILD, PARENT, SIBLING, GRANDPARENT, GRANDCHILD, TENANT, OTHER, UNKNOWN` |
| `relationship_head_id` | BIGINT FK `residents` | Chủ hộ tại thời điểm ghi quan hệ. Bắt buộc với mọi giá trị trừ `UNKNOWN` và `TENANT` |
| `relationship_updated_at`, `relationship_updated_by` | TIMESTAMP(6), FK `accounts` | Người và thời điểm cập nhật |

Mapping tiếng Việt: Chủ hộ = HEAD, Vợ/chồng = SPOUSE, Con = CHILD, Cha/mẹ = PARENT, Anh/chị/em = SIBLING, Ông/bà = GRANDPARENT, Cháu = GRANDCHILD, Người thuê = TENANT, Khác = OTHER, Chưa xác định = UNKNOWN.

Khi nâng cấp, chỉ hai loại dữ liệu đã ghi rõ được chuyển đổi: chủ hộ hiện hành thành HEAD, `household_role = 'TENANT'` thành TENANT. Các nhân khẩu khác nhận `UNKNOWN` để ADMIN bổ sung. Hệ thống không suy quan hệ từ họ tên.

**Rà soát khi đổi chủ hộ** không cần trigger. Mỗi quan hệ được neo vào chủ hộ lúc ghi. Khi `households.head_resident_id` đổi, view `resident_relationships` trả `NEEDS_REVIEW` cho các thành viên đang neo vào chủ hộ cũ. Chủ hộ mới hiển thị `HEAD`. Dữ liệu đã lưu không bị ghi đè. Quy tắc tối đa một chủ hộ được giữ bằng khóa duy nhất `uq_residents_current_head` (V6) và FK ghép `fk_household_head` (V5).

### 4.5. Mã phiếu ngắn (V15)

- `payments.short_code VARCHAR(20) ascii NOT NULL UNIQUE` theo định dạng `^(PT|DG)yymm-[0-9]{4,10}$`. PT dùng cho phiếu thu phí (`charge_id` có giá trị), DG cho phiếu đóng góp.
- `yymm` lấy theo tháng Việt Nam (UTC+7) của `received_at`, tính qua epoch nên không phụ thuộc `time_zone` của phiên.
- `payment_code_counters(prefix, period, last_number)` có khóa chính `(prefix, period)`.
- `receipt_code` (`BM-<uuid>`) và `operation_id` giữ nguyên vai trò khóa nội bộ, idempotency và phục hồi. Mã ngắn chỉ để hiển thị và tra cứu.
- Backfill đánh số giao dịch cũ theo `(prefix, tháng)`, sắp theo `received_at, id`, rồi khởi tạo bộ đếm bằng số lớn nhất đã cấp.
- Thêm index `(recorded_by, received_at)` cho truy vấn giao dịch theo thủ quỹ.

### 4.6. Bảng và cột V18–V23

| Bảng hoặc cột | Bản | Ghi chú |
| --- | --- | --- |
| `household_vehicles` | V18 | Xe theo hộ: loại CAR/MOTORBIKE, biển số duy nhất, chủ hộ đăng ký (`registered_head_id`, `household_id`) và ADMIN ghi nhận |
| `charges.fee_rate_id` | V19 | NULL với khoản thu hộ nhập tay. Số tiền lấy từ thông báo nhà cung cấp |
| `resident_portal_accounts` | V20 | PK `account_id`. Mỗi căn tối đa một tài khoản USER, gắn với hộ và chủ hộ hiện hành |
| `resident_member_requests` | V20 | Yêu cầu thêm nhân khẩu (MEMBER/TENANT) do chủ hộ gửi. `resident_id` được gán khi ADMIN duyệt |
| `resident_feedback` | V20 | Nội dung phản ánh, trạng thái và ADMIN xử lý |
| `cashier_registration_requests.pending_password_hash` | V21 | Hash BCrypt khi chờ duyệt, được dọn sau khi duyệt hoặc từ chối |
| `apartment_code_history` | V22 | PK `apartment_id`, `previous_code` và `new_code` duy nhất |
| `buildings` (vị trí, năm, `site_area_m2`, số tầng theo khối) | V23 | CHECK chỉ tòa A hoạt động và cơ cấu 1 kiot + 4 đế + 24 nhà ở + 1 penthouse |
| `apartments.floor_zone` | V23 | Cột sinh từ tầng: `KIOSK` (1), `PODIUM` (2–5), `RESIDENTIAL` (6–29), `PENTHOUSE` (30) |

## 5. Trigger

| Trigger | Bảng / sự kiện | Trách nhiệm |
| --- | --- | --- |
| `trg_apartments_building_bi` | apartments BEFORE INSERT | Nếu thiếu `building_id`, tìm tòa theo `tower`, tạo tòa nếu chưa có. Nếu có `building_id`, đặt `tower = buildings.code` |
| `trg_apartments_building_bu` | apartments BEFORE UPDATE | Đổi `building_id` thì cập nhật `tower` theo. Sửa trực tiếp `tower` bị từ chối |
| `trg_cba_bi` | cashier_building_assignments BEFORE INSERT | Người được phân công là CASHIER chưa xóa, người phân công là ADMIN đang hoạt động, tòa đang hoạt động, không chồng lấn khoảng thời gian. Khóa dòng tài khoản để kiểm tra tuần tự |
| `trg_cba_bu` | … BEFORE UPDATE | Chỉ cho kết thúc phân công một lần (ADMIN, `ended_at` tự điền). Các cột lịch sử khác chỉ đọc |
| `trg_cba_bd` | … BEFORE DELETE | Cấm xóa, lịch sử phân công được giữ |
| `trg_crr_bi` | cashier_registration_requests BEFORE INSERT | Yêu cầu luôn bắt đầu ở PENDING, tên đăng nhập chưa tồn tại, tòa đang hoạt động |
| `trg_crr_bu` | … BEFORE UPDATE | Duyệt, từ chối và cấp tài khoản (mục 5.1) |
| `trg_crr_bd` | … BEFORE DELETE | Cấm xóa yêu cầu đã duyệt hoặc đã từ chối |
| `trg_payments_short_code_bi` | payments BEFORE INSERT | Sinh mã ngắn bằng bộ đếm có khóa dòng. Cấm client tự gửi mã |
| `trg_payments_immutable_bu` | payments BEFORE UPDATE | Cấm sửa mã, số tiền, đối tượng thu, thời điểm, người thu, UUID và fingerprint. Cho sửa trường hiển thị |
| `trg_payments_no_delete`, `trg_payment_reversals_no_delete` | BEFORE DELETE | Giao dịch và bút toán đảo không bao giờ bị xóa |
| `trg_fee_rates_history_bu` | fee_rates BEFORE UPDATE | Đơn giá đã được khoản phải thu dùng thì không được sửa |
| `trg_fee_types_history_bu` | fee_types BEFORE UPDATE | Loại phí đã dùng thì giữ nguyên `code` và `nature`. FK RESTRICT chặn xóa vật lý |
| `trg_billing_periods_final_bu`, `trg_billing_periods_no_delete` | billing_periods | Kỳ đã chốt không mở lại, không đổi tháng, không xóa |
| `trg_charges_final_bi/bu/bd` | charges | Không thêm, sửa hoặc xóa khoản của kỳ đã chốt. Không xóa khoản đã có giao dịch |

Lỗi nghiệp vụ dùng `SIGNAL SQLSTATE '45000'` với `MESSAGE_TEXT` bắt đầu bằng mã ổn định, ví dụ `REGISTRATION_LOGIN_TAKEN: ...`. Backend ánh xạ phần mã trước dấu `:` sang HTTP. Bảng ánh xạ ở [hợp đồng dữ liệu](SMART_DATA_CONTRACT.md#6-mã-lỗi-từ-trigger).

### 5.1. Trigger duyệt đăng ký thủ quỹ

MySQL không cho trigger cập nhật chính bảng đang kích hoạt nó. Vì vậy `trg_crr_bu` là trigger BEFORE UPDATE: trigger ghi sang bảng khác rồi gán giá trị vào `NEW.*`.

```mermaid
sequenceDiagram
  participant BE as Backend (ADMIN)
  participant R as cashier_registration_requests
  participant A as accounts
  participant G as cashier_building_assignments
  participant L as audit_events
  BE->>R: UPDATE status='APPROVED', reviewed_by, approved_password_hash WHERE id=? AND status='PENDING'
  R->>R: OLD.status phải là PENDING; reviewer là ADMIN ACTIVE, không trùng liên hệ người đăng ký
  R->>R: hash đúng {bcrypt}; tòa đang hoạt động; login chưa tồn tại
  R->>A: INSERT CASHIER ACTIVE (login, hash, họ tên, liên hệ, created_by=reviewer)
  R->>G: INSERT phân công tòa từ hôm nay (trg_cba_bi kiểm tra tiếp)
  R->>L: APPROVE_CASHIER_REGISTRATION + CREATE_CASHIER
  R->>R: NEW.account_id = id mới; NEW.approved_password_hash = NULL; reviewed_at
```

Các bảo đảm:

- **Chỉ PENDING → APPROVED tạo tài khoản.** Mọi cập nhật lên yêu cầu đã duyệt hoặc đã từ chối đều trả `REGISTRATION_ALREADY_REVIEWED`.
- **Từ chối không tạo tài khoản.** Lý do từ chối là bắt buộc, trigger chỉ ghi audit `REJECT_CASHIER_REGISTRATION`.
- **Duyệt lặp lại hoặc đồng thời không tạo trùng.** Khóa dòng InnoDB tuần tự hóa các UPDATE. Phiên đến sau đọc `OLD.status = 'APPROVED'` nên bị từ chối. `accounts.login UNIQUE` là lớp chặn cuối.
- **Tên đăng nhập đã tồn tại thì không tạo.** Lỗi được kiểm tra khi gửi, khi đổi login và khi duyệt.
- **Cần phân công tòa hợp lệ.** Tòa phải tồn tại và đang hoạt động. Phân công cũng phải qua `trg_cba_bi`.
- **Nguyên tử.** Mọi lỗi trong trigger làm hỏng cả câu UPDATE: không tạo tài khoản, phân công hay audit, và yêu cầu vẫn ở PENDING. Kiểm thử T06 xác nhận điều này.
- **Không tự duyệt.** Người đăng ký chưa có tài khoản nên không thể đăng nhập để duyệt. Trigger từ chối người duyệt có `accounts.contact` trùng email hoặc số điện thoại của người đăng ký (`REGISTRATION_SELF_REVIEW`).

**Phân định trách nhiệm**

| Database (trigger, constraint) | Backend (cần bổ sung, xem hợp đồng) |
| --- | --- |
| Toàn vẹn trạng thái, tính duy nhất, tạo tài khoản + phân công + audit nguyên tử | `@PreAuthorize("hasRole('ADMIN')")`, CSRF, validate DTO |
| Kiểm tra người duyệt là ADMIN ACTIVE và định dạng hash | Sinh hash bằng `PasswordEncoder.encode(...)` (dạng `{bcrypt}$2a$10$...`) trước khi UPDATE |
| Ghi audit cho duyệt và từ chối | **Không** ghi thêm `CREATE_CASHIER` để tránh trùng audit |
| Từ chối thao tác lặp hoặc sai trạng thái | Ánh xạ mã lỗi trigger sang 409/400, chạy UPDATE trong `@Transactional` |
| | Quyết định cách chuyển mật khẩu ban đầu: mật khẩu demo ở môi trường demo, kênh nội bộ ở môi trường khác |

## 6. View (V14, V17, V23)

Mọi view dùng `SQL SECURITY INVOKER`. "Hôm nay" tính bằng `DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)`, giống V9.

| View | Một dòng là | Dùng cho |
| --- | --- | --- |
| `resident_relationships` | Một nhân khẩu chưa xóa | Quan hệ hiệu lực với chủ hộ hiện tại, cờ `needs_review` |
| `household_residency_summary` | Một hộ | Chủ hộ và số người có mặt, thường trú, tạm trú, tạm vắng |
| `apartment_period_debt` | Một căn × một kỳ | Phải thu, đã thu, còn nợ, `payment_status` = PAID / PARTIAL / UNPAID |
| `apartment_profiles` | Một căn | Tòa, tầng, diện tích, hộ hiện tại, chủ hộ, số nhân khẩu, tổng phải thu, đã thu, còn nợ, tổng đóng góp |
| `building_period_debt` | Một tòa × một kỳ | Công nợ và số căn đã đủ, một phần, chưa thu |
| `building_occupancy` | Một tòa | Số căn có người, trống, cần rà soát và số nhân khẩu theo tình trạng |
| `payment_ledger` | Một giao dịch | Mã ngắn, loại, căn, tòa, kỳ, thủ quỹ, đã đảo hay chưa |
| `monthly_collection_summary` | Tháng × loại thu | Tổng gộp, tổng đã đảo, thực thu |
| `campaign_contribution_summary` | Một quỹ | Số lượt, số căn đóng góp, thực thu, số tiền đã đảo |
| `cashier_assignment_overview` | Một phân công | Lịch sử phân công, `is_active` theo ngày hôm nay |
| `cashier_active_buildings` | (cashier, building) đang hiệu lực | **Nguồn kiểm tra phạm vi thủ quỹ** (chỉ CASHIER ACTIVE và tòa đang hoạt động) |
| `cashier_registration_overview` | Một yêu cầu | Hàng chờ duyệt và lịch sử duyệt |
| `building_floor_usage` (V23) | Một tòa × một tầng | Số căn, diện tích đã dùng và còn trống (`free_area_m2`) so với khu đất 450 m² |

Định nghĩa đếm trong `household_residency_summary`:

- `present_count`: trạng thái hiệu lực khác DEPARTURE, kể cả người đang tạm vắng.
- `permanent_count`: loại cư trú PERMANENT, không đi và không tạm vắng.
- `temporary_count`: đang có sự kiện TEMP_STAY hoặc loại cư trú TEMPORARY, trừ người đã đi hoặc đang tạm vắng.
- `absent_count`: đang tạm vắng.

Mọi số tiền bắt buộc đều lấy từ `mandatory_charge_debt` (V10), nên các view thống nhất với màn hình hiện có. Đóng góp tự nguyện không bao giờ cộng vào công nợ bắt buộc.

## 7. Phân quyền theo tòa

Từ V22 chỉ tòa A hoạt động. Thủ quỹ còn phân công được chuyển sang tòa A và yêu cầu đang chờ cũng chuyển về tòa A. Quy tắc dưới đây vẫn được trigger V13 áp dụng.

Quy tắc phân công:

- Một tòa có thể có nhiều thủ quỹ, và một thủ quỹ có thể phụ trách nhiều tòa.
- ADMIN phân công và kết thúc phân công. Phân công không xóa được.
- Không có hai phân công chồng lấn cho cùng một cặp thủ quỹ–tòa. Mỗi cặp có tối đa một phân công đang mở.
- Phân công thay đổi không ảnh hưởng giao dịch cũ. `payments.recorded_by` và `collector_snapshot` giữ đúng người đã thu.

Backend cần kiểm tra phạm vi trong service, ngay sau khi khóa đối tượng thu và trước khi ghi:

```sql
-- Thủ quỹ :cashier được thao tác trên căn :apartment hôm nay?
SELECT EXISTS (
  SELECT 1 FROM cashier_active_buildings s
  JOIN apartments a ON a.building_id = s.building_id
  WHERE s.cashier_id = :cashier AND a.id = :apartment);

-- Danh sách tòa của thủ quỹ đang đăng nhập (để lọc danh sách căn, khoản thu, giao dịch).
SELECT building_id FROM cashier_active_buildings WHERE cashier_id = :cashier;
```

EXPLAIN trên dữ liệu seed: truy vấn thứ nhất dùng `PRIMARY` của `apartments` và `uq_cba_open` của phân công (`const`/`ref`, 1 dòng). ADMIN không bị giới hạn theo tòa. Thủ quỹ không có phân công đang hiệu lực không được truy xuất căn nào (deny by default). Gợi ý trả 404 khi đối tượng nằm ngoài phạm vi để không lộ sự tồn tại của nó.

## 8. Trạng thái nghiệp vụ

| Đối tượng | Trạng thái | Chuyển tiếp hợp lệ |
| --- | --- | --- |
| Yêu cầu đăng ký | PENDING, APPROVED, REJECTED | PENDING → APPROVED, PENDING → REJECTED. Hai trạng thái sau là cuối |
| Phân công | Mở (`ends_on` NULL), Đã lên lịch kết thúc, Đã kết thúc | Mở → có `ends_on`, chỉ một lần |
| Tòa | `active` TRUE/FALSE | ADMIN bật/tắt. Tòa tắt không nhận phân công hoặc đăng ký mới |
| Kỳ thu | DRAFT (đang thu), FINALIZED (đã chốt) | DRAFT → FINALIZED, không quay lại |
| Thanh toán căn/kỳ (tính toán) | UNPAID, PARTIAL, PAID | Suy ra từ giao dịch chưa đảo |
| Quan hệ hiệu lực (tính toán) | Giá trị enum, UNKNOWN, NEEDS_REVIEW | NEEDS_REVIEW hết khi ADMIN ghi lại quan hệ theo chủ hộ mới |

## 9. Truy vấn mẫu

```sql
-- Hồ sơ tổng hợp một căn và danh sách nhân khẩu kèm quan hệ.
SELECT * FROM apartment_profiles WHERE apartment_code = 'A-201';
SELECT r.full_name, r.effective_relationship, r.needs_review, s.effective_status
FROM resident_relationships r JOIN resident_effective_status s ON s.resident_id = r.resident_id
JOIN apartments a ON a.id = r.apartment_id
WHERE a.code = 'A-201' AND r.household_id = (SELECT current_household_id FROM apartment_profiles WHERE apartment_code = 'A-201');

-- Lịch sử chuyển đến, chuyển đi, tạm trú và tạm vắng của căn, kể cả hộ cũ.
SELECT h.label, r.full_name, e.event_type, e.start_on, e.end_on
FROM households h JOIN residents r ON r.household_id = h.id JOIN residency_events e ON e.resident_id = r.id
WHERE h.apartment_id = :apartment ORDER BY e.start_on, e.id;

-- Công nợ một tòa theo kỳ và danh sách căn còn nợ.
SELECT * FROM building_period_debt WHERE building_code = 'A' ORDER BY billing_month;
SELECT a.code, d.charged, d.paid, d.balance, d.payment_status
FROM apartment_period_debt d JOIN apartments a ON a.id = d.apartment_id
WHERE d.building_id = :building AND d.period_id = :period AND d.balance > 0 ORDER BY a.code;

-- Tra giao dịch theo mã ngắn (index duy nhất) và giao dịch của một thủ quỹ.
SELECT * FROM payment_ledger WHERE short_code = 'PT2612-0007';
SELECT * FROM payment_ledger WHERE recorded_by = :cashier AND received_on BETWEEN :from AND :to;

-- Hàng chờ duyệt và phân công hiện hành.
SELECT * FROM cashier_registration_overview WHERE status = 'PENDING' ORDER BY submitted_at;
SELECT * FROM cashier_assignment_overview WHERE is_active ORDER BY building_code, cashier_login;

-- Kết thúc phân công và phân công mới (ADMIN).
UPDATE cashier_building_assignments SET ends_on = :date, ended_by = :admin WHERE id = :id AND ends_on IS NULL;
INSERT INTO cashier_building_assignments (cashier_id, building_id, starts_on, assigned_by) VALUES (:cashier, :building, :date, :admin);
```

## 10. Đồng thời, giao dịch và hiệu năng

- **Thu tiền:** thứ tự khóa hiện tại là mã thao tác → khoản hoặc quỹ → bộ đếm mã ngắn (V15). Bộ đếm luôn bị khóa sau cùng nên không tạo vòng chờ. Giao dịch cùng loại trong cùng tháng được tuần tự hóa tại dòng bộ đếm đến khi commit. Với quy mô một chung cư, thời gian giữ khóa chỉ bằng thời gian của một transaction thu tiền.
- **Mã không trùng, không tái sử dụng:** nếu giao dịch rollback, lần tăng bộ đếm cũng rollback, nên số chưa từng được commit cho phiếu nào. Mọi mã đã commit được bảo vệ bằng UNIQUE. Khi vượt 9999, phần số tự mở rộng (`PT2612-10000`), không quay vòng.
- **Duyệt thủ quỹ:** khóa dòng yêu cầu. Trigger phân công khóa dòng tài khoản thủ quỹ (`FOR UPDATE`) để kiểm tra chồng lấn tuần tự. Backend nên khóa tài khoản trước khi khóa phân công nếu có thao tác khác trên cùng tài khoản.
- **View:** các view tổng hợp được tính khi đọc (bảng dẫn xuất). Trên seed 72 căn và 341 giao dịch, `apartment_profiles` toàn bảng mất khoảng 32 ms và `building_period_debt` khoảng 16 ms. Màn hình danh sách nên lọc theo căn, tòa hoặc kỳ. Nếu dữ liệu lớn hơn nhiều, backend nên dùng truy vấn bảng nguồn có điều kiện thay vì đọc view toàn bảng.
- **Tránh N+1:** danh sách căn nên đọc `apartment_profiles` một lần theo bộ lọc thay vì gọi chi tiết từng căn. Danh sách nhân khẩu đọc `resident_relationships` theo `household_id` qua index `idx_resident_household_name`.

## 11. Dữ liệu demo

Các số liệu và mã căn ở bảng dưới ghi lại bộ demo V17. Từ V23, seed mới tạo 72 căn trên 24 tầng nhà ở (6–29) và 1 penthouse ở tầng 30 của tòa A. Tầng 1 kiot và tầng 2–5 khối đế không có hộ cư trú. Hướng dẫn sử dụng seed hiện tại nằm trong [README_DATABASE](README_DATABASE.md#bước-5-nạp-dữ-liệu-demo-tùy-chọn).

[`scripts/seed-demo.sql`](../scripts/seed-demo.sql) tạo một chung cư hư cấu trên schema V17 rỗng.

| Nhóm | Nội dung |
| --- | --- |
| Tòa, căn | 3 tòa A/B/C × 8 tầng (2–9) × 3 căn = 72 căn. Có 63 căn có người ở, 8 căn trống và 1 căn cần rà soát (C-202). A-401 đổi hộ giữa tháng 11: hộ cũ còn nợ kỳ 11. A-703 trống sau khi hộ cũ chuyển đi ngày 30/09. A-802 vừa đổi chủ hộ (NEEDS_REVIEW). A-502 có một phiếu tháng 10 bị đảo |
| Hộ, nhân khẩu | 65 hộ (2 hộ đã kết thúc) và 190 nhân khẩu. Hiện có mặt 185 người: 160 thường trú, 21 tạm trú, 4 tạm vắng. Có 6 hộ thuê |
| Quan hệ | HEAD 63, CHILD 45, SPOUSE 40, PARENT 7, GRANDPARENT 3, GRANDCHILD 2, SIBLING 2 và TENANT 10. Có 15 UNKNOWN mô phỏng dữ liệu cũ và 3 NEEDS_REVIEW sau khi đổi chủ hộ |
| Tài khoản | ADMIN bootstrap và `bqt.thanh`. Thủ quỹ: `thuquy.lan` (A), `thuquy.minh` (B), `thuquy.hoa` (B và C), `thuquy.son` (C, tạo qua trigger duyệt), `thuquy.cu` (LOCKED, phân công tòa A đã kết thúc) |
| Đăng ký | 1 APPROVED, 2 PENDING, 1 REJECTED |
| Phí, kỳ | DV 4.500 rồi 5.000 đồng/m²/tháng từ 11/2026, QL 100.000 đồng/căn/tháng. Kỳ 10 và 11/2026 đã chốt, kỳ 12/2026 đang thu. Mỗi kỳ đều có căn đã đủ, một phần và chưa thu |
| Giao dịch | 259 phiếu PT (có trả hai đợt và một phiếu đã đảo) và 82 phiếu DG. Mã từ `PT2610-0001` và `DG2608-0001` |
| Quỹ | 1 quỹ đã đóng và 2 quỹ đang mở |

Bảo vệ chống chạy nhầm:

- Seed yêu cầu `@bluemoon_demo_confirm` bằng đúng tên schema và yêu cầu hash mật khẩu demo.
- Seed từ chối schema dưới V17, schema chưa có ADMIN và schema đã có tòa, căn, phí, kỳ, quỹ, giao dịch hoặc yêu cầu.
- Toàn bộ seed chạy trong một transaction. Seed ghi dấu `audit_events.action = 'DEMO_SEED'`, là điều kiện bắt buộc để chạy script reset mật khẩu.

Mật khẩu demo dùng chung (giá trị do nhóm thống nhất cho môi trường local) không nằm trong Git:

1. `.\scripts\New-BlueMoonDemoPasswordSql.ps1` đọc mật khẩu từ `$env:BLUEMOON_DEMO_PASSWORD` hoặc dấu nhắc ẩn. Script dùng `BCryptPasswordEncoder` của `spring-security-crypto`, cùng thuật toán với backend, rồi in ra `SET @bluemoon_demo_password_hash = '{bcrypt}...';`.
2. Seed gán hash này cho mọi tài khoản ACTIVE hoặc LOCKED, kể cả ADMIN bootstrap. `scripts/reset-demo-passwords.sql` đặt lại hash và tăng `auth_revision` để thu hồi phiên cũ. Cả hai script giữ nguyên trạng thái khóa, không mở khóa tài khoản và không chạm vào giao dịch.

## 12. Hướng dẫn nâng cấp

1. **Cấp quyền một lần cho mỗi server.** Chạy `.\scripts\Setup-BlueMoonMySql.ps1 -GrantsOnly` (thêm `-Database/-AppUser/-MigrationUser` nếu khác mặc định) rồi dán SQL bằng tài khoản quản trị MySQL. SQL thêm quyền `TRIGGER` cho tài khoản migration và chạy `SET PERSIST log_bin_trust_function_creators = 1`. MySQL 8 bật binary log mặc định, nên thiếu cờ này sẽ làm V12 lỗi 1419 khi tạo trigger.
2. **Sao lưu.** Dừng backend và chạy `scripts/Backup-BlueMoon.ps1`. Phục hồi thử vào một schema riêng theo [quy trình hiện có](DATABASE.md#xử-lý-lỗi-khi-khởi-động-mysql-và-flyway).
3. **Thử trên bản sao.** Khởi động backend trỏ vào bản phục hồi để Flyway áp dụng V12–V17. Đối chiếu số dòng, tổng tiền và số dư trước và sau. Có thể dùng các truy vấn ở [báo cáo kiểm thử](DATABASE_TEST_REPORT.md#3-nâng-cấp-v11--v17-trên-dữ-liệu-có-sẵn).
4. **Rà soát sau nâng cấp:**
   - căn thuộc tòa `UNASSIGNED`;
   - nhân khẩu `UNKNOWN` trong `resident_relationships`;
   - mã ngắn của giao dịch cũ;
   - phân công thủ quỹ: mặc định chưa có, nên khi backend bật kiểm tra phạm vi, ADMIN cần phân công trước.
5. Chỉ áp dụng lên schema đang dùng sau khi người phụ trách duyệt. Flyway trong MySQL không chạy DDL trong transaction. Nếu một migration lỗi giữa chừng, xử lý theo quy trình repair trong DATABASE.md.

Muốn tạo môi trường demo mới, tạo schema rỗng (ví dụ `bluemoon_demo`), chạy backend một lần với bootstrap ADMIN, rồi làm theo phần đầu của `scripts/seed-demo.sql`.

## 13. Giới hạn và câu hỏi mở

- Backend đã dùng luồng đăng ký và duyệt thủ quỹ (V13, V21) và mã phiếu ngắn (V15). **Kiểm tra phạm vi theo tòa và sửa quan hệ nhân khẩu vẫn chưa có API.** Xem [hợp đồng dữ liệu](SMART_DATA_CONTRACT.md#5-api-backend-cần-bổ-sung-hoặc-thay-đổi). Trước khi có các API này, CASHIER vẫn thấy dữ liệu toàn chung cư như hiện tại.
- `AccountService.create` vẫn cho ADMIN tạo CASHIER trực tiếp mà không kèm phân công. Nhóm cần quyết định giữ luồng này song song với luồng đăng ký hay bắt buộc phân công khi tạo.
- Kiểm tra tự duyệt chỉ đối chiếu liên hệ của người duyệt với người đăng ký. Luồng đăng ký công khai cần thêm giới hạn tần suất và CAPTCHA ở backend.
- Trigger căn hộ tự tạo tòa khi gặp mã `tower` mới, để giữ luồng thêm căn hiện tại và các smoke test. Khi có API quản lý tòa, backend nên gửi `building_id` và nhóm có thể bỏ việc tự tạo tòa trong một migration sau.
- `payments.received_at` là `TIMESTAMP` (V3), nên chỉ lưu được đến 2038-01-19. Đây là giới hạn có sẵn từ trước, chưa xử lý trong đợt này.
- Biểu phí DV 5.000 đồng/m² và QL 100.000 đồng/căn là số liệu demo, cần đối chiếu BRS gốc. Phí gửi xe (V18) và thu hộ điện, nước, internet (V19) đã có, xem DATABASE.md.
- Kết quả đã kiểm thử trên MySQL 8.0.46. Các bản ghi trước ghi nhận MySQL 26.10 trên một số máy, cần chạy lại `tests/smart_db_smoke.py` trên bản đó. Script này còn khóa ở V17 và cần cập nhật trước khi chạy trên V23.
