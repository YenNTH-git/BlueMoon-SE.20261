# Hợp đồng dữ liệu Smart Database (V12–V17)

Tài liệu dành cho thành viên frontend và backend khi tích hợp các cấu trúc dữ liệu mới. Mục 1–4 mô tả dữ liệu đã có trong database ở V17. Mục 5 mô tả các API **đề xuất** ở giai đoạn V17; nhóm cần duyệt trước khi làm. Thiết kế và lý do nằm ở [SMART_DATABASE_DESIGN.md](SMART_DATABASE_DESIGN.md).

> **Tình trạng tới V23.** Đăng ký và duyệt thủ quỹ đã triển khai với đường dẫn khác đề xuất ở mục 5.2: `POST /cashier-registration` và `/accounts/registration-requests`, ứng viên tự đặt mật khẩu (V21). Mã phiếu ngắn ở mục 5.6 đã có. API tòa nhà, phân công, kiểm tra phạm vi CASHIER và quan hệ nhân khẩu (mục 5.1, 5.3–5.5) chưa triển khai. Từ V22 chỉ còn tòa A, nên các ví dụ tòa B trong tài liệu là dữ liệu minh họa của V17. Hợp đồng đang áp dụng nằm ở [API.md](API.md).

## 1. Quy ước chung

| Mục | Quy ước (giữ như API hiện hành) |
| --- | --- |
| Tên field JSON | camelCase, ví dụ `shortCode`, `buildingId` |
| ID | Chuỗi số thập phân, ví dụ `"12"`. DB lưu BIGINT |
| Tiền VND | Chuỗi số nguyên không dấu phân cách, ví dụ `"1250000"`. DB lưu `DECIMAL(18,0)`, Java dùng `BigDecimal` |
| Diện tích, đơn giá | Chuỗi thập phân, ví dụ `"75.20"`, `"5000"` |
| Ngày nghiệp vụ | `YYYY-MM-DD` theo lịch Việt Nam |
| Thời điểm | ISO-8601 UTC (`2026-12-02T02:30:00Z`). Frontend hiển thị theo `Asia/Ho_Chi_Minh` |
| Tháng kỳ thu | `YYYY-MM` trong API, `DATE` ngày 01 trong DB |
| Enum | Chuỗi in hoa như trong DB. Nhãn tiếng Việt chỉ tạo ở frontend |
| Nullable | Field nullable trả `null`, không bỏ khỏi JSON |

## 2. Enum

| Enum | Giá trị | Nhãn đề xuất |
| --- | --- | --- |
| `AccountRole` | `ADMIN`, `CASHIER` | Ban quản trị, Thủ quỹ |
| `AccountStatus` | `ACTIVE`, `LOCKED`, `DELETED` | Hoạt động, Đã khóa, Đã xóa |
| `RegistrationStatus` | `PENDING`, `APPROVED`, `REJECTED` | Chờ duyệt, Đã duyệt, Bị từ chối |
| `Relationship` (lưu) | `HEAD`, `SPOUSE`, `CHILD`, `PARENT`, `SIBLING`, `GRANDPARENT`, `GRANDCHILD`, `TENANT`, `OTHER`, `UNKNOWN` | Chủ hộ, Vợ/chồng, Con, Cha/mẹ, Anh/chị/em, Ông/bà, Cháu, Người thuê, Khác, Chưa xác định |
| `EffectiveRelationship` (tính) | Các giá trị trên và `NEEDS_REVIEW` | Thêm "Cần rà soát (đã đổi chủ hộ)" |
| `HouseholdRole` | `HEAD`, `MEMBER`, `TENANT` | Giữ nguyên ý nghĩa V6 |
| `ResidencyType` | `PERMANENT`, `TEMPORARY` | Thường trú, Tạm trú |
| `EffectiveStatus` | `ARRIVAL`, `DEPARTURE`, `TEMP_STAY`, `TEMP_ABSENCE`, `RECORDED` | Đang ở, Đã chuyển đi, Tạm trú, Tạm vắng, Đã lập hồ sơ |
| `OccupancyStatus` | `OCCUPIED`, `VACANT`, `null` | Có người ở, Trống, Cần rà soát |
| `PeriodStatus` | `DRAFT`, `FINALIZED` | Đang thu, Đã chốt |
| `PaymentStatus` (tính) | `UNPAID`, `PARTIAL`, `PAID` | Chưa thu, Thu một phần, Đã thu đủ |
| `PaymentKind` | `MANDATORY`, `CONTRIBUTION` | Phiếu thu phí (PT), Phiếu đóng góp (DG) |
| `PaymentMethod` | `CASH`, `TRANSFER` | Tiền mặt, Chuyển khoản |

## 3. Bảng (mức database)

Ký hiệu: **N** = nullable. "Trigger" nghĩa là giá trị do database sinh ra; client không gửi.

### 3.1. `buildings`

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| id | BIGINT | | PK |
| code | VARCHAR(16) | | UNIQUE, `A-Z0-9` in hoa |
| name | VARCHAR(150) | | |
| description | VARCHAR(500) | N | |
| active | BOOLEAN | | Tòa ngừng hoạt động không nhận phân công hoặc đăng ký mới |
| created_at | TIMESTAMP(6) | | Mặc định |

### 3.2. `apartments` (cột mới)

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| building_id | BIGINT | | FK `buildings.id`. Nguồn chuẩn xác định tòa |
| tower | VARCHAR(16) | N | Chỉ đọc, trigger đồng bộ bằng `buildings.code`. NULL với căn legacy thuộc `UNASSIGNED` |

### 3.3. `cashier_registration_requests`

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| id | BIGINT | | PK |
| full_name | VARCHAR(150) | | |
| requested_login | VARCHAR(120) | | `^[A-Za-z0-9._-]{3,120}$`. Không được trùng `accounts.login` hoặc yêu cầu PENDING khác |
| phone | VARCHAR(16) | N | Bắt buộc có `phone` hoặc `email` |
| email | VARCHAR(180) | N | |
| requested_building_id | BIGINT | | FK `buildings.id`. ADMIN có thể đổi trước khi duyệt |
| note | VARCHAR(500) | N | |
| submitted_at | TIMESTAMP(6) | | Mặc định, không sửa |
| status | VARCHAR(16) | | `RegistrationStatus` |
| reviewed_by | BIGINT | N | FK `accounts.id` (ADMIN) |
| reviewed_at | TIMESTAMP(6) | N | Trigger điền nếu bỏ trống |
| rejection_reason | VARCHAR(500) | N | Bắt buộc khi REJECTED |
| approved_password_hash | VARCHAR(255) | N | **Chỉ ghi, luôn NULL sau câu lệnh.** Backend gửi hash `{bcrypt}` cùng `status='APPROVED'` |
| account_id | BIGINT | N | Trigger sinh. UNIQUE, FK `accounts.id` |

### 3.4. `cashier_building_assignments`

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| id | BIGINT | | PK |
| cashier_id | BIGINT | | FK `accounts.id`, role CASHIER |
| building_id | BIGINT | | FK `buildings.id` |
| starts_on | DATE | | |
| ends_on | DATE | N | NULL = chưa kết thúc |
| assigned_by | BIGINT | | FK `accounts.id`, ADMIN |
| assigned_at | TIMESTAMP(6) | | Mặc định |
| ended_by | BIGINT | N | Bắt buộc khi có `ends_on` |
| ended_at | TIMESTAMP(6) | N | Trigger điền nếu bỏ trống |
| note | VARCHAR(500) | N | |
| registration_request_id | BIGINT | N | FK yêu cầu đăng ký sinh ra phân công |

### 3.5. `residents` (cột mới)

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| relationship_to_head | VARCHAR(16) | | `Relationship`, mặc định `UNKNOWN` |
| relationship_head_id | BIGINT | N | FK `residents.id`. Bắt buộc trừ khi `UNKNOWN` hoặc `TENANT`. Backend đặt bằng `households.head_resident_id` hiện tại khi lưu quan hệ |
| relationship_updated_at | TIMESTAMP(6) | N | |
| relationship_updated_by | BIGINT | N | FK `accounts.id` |

### 3.6. `payments` (cột mới) và `payment_code_counters`

| Cột | Kiểu | N | Ghi chú |
| --- | --- | --- | --- |
| payments.short_code | VARCHAR(20) ascii | | Trigger sinh, UNIQUE, bất biến. `PTyymm-nnnn` hoặc `DGyymm-nnnn`, phần số có thể dài hơn 4 chữ số |
| payment_code_counters.prefix | CHAR(2) | | `PT` hoặc `DG` |
| payment_code_counters.period | CHAR(4) | | `yymm` |
| payment_code_counters.last_number | INT UNSIGNED | | Số đã cấp gần nhất. Chỉ trigger ghi |

## 4. View dùng cho backend

| View | Khóa | Cột |
| --- | --- | --- |
| `apartment_profiles` | apartment_id | apartment_code, building_id, building_code, building_name, floor, area_m2, occupancy_status (N), current_household_id (N), current_household_label (N), household_started_on (N), head_resident_id (N), head_name (N), present_count, permanent_count, temporary_count, absent_count, total_charged, total_paid, total_balance, total_contributed |
| `household_residency_summary` | household_id | apartment_id, label, started_on, ended_on (N), is_current, head_resident_id (N), head_name (N), resident_count, present_count, permanent_count, temporary_count, absent_count |
| `resident_relationships` | resident_id | household_id, apartment_id, resident_code, full_name, household_role (N), residency_type (N), recorded_relationship, relationship_head_id (N), head_resident_id (N), effective_relationship, needs_review (0/1) |
| `apartment_period_debt` | (apartment_id, period_id) | building_id, billing_month, period_status, charged, paid, balance, payment_status |
| `building_period_debt` | (building_id, period_id) | building_code, billing_month, period_status, apartment_count, charged, paid, balance, paid_apartments, partial_apartments, unpaid_apartments |
| `building_occupancy` | building_id | building_code, building_name, active, apartment_count, occupied_count, vacant_count, review_count, present_count, permanent_count, temporary_count, absent_count |
| `payment_ledger` | payment_id | short_code, receipt_code, operation_id, payment_kind, charge_id (N), period_id (N), billing_month (N), campaign_id (N), apartment_id (N), apartment_code (N), building_id (N), building_code (N), amount, method (N), payer_name (N), received_at, received_on, recorded_by, recorded_by_login, collector_name, reversed (0/1), reversed_at (N) |
| `monthly_collection_summary` | (month, payment_kind) | payment_count, gross_amount, reversed_amount, net_amount |
| `campaign_contribution_summary` | campaign_id | title, status, start_on, end_on (N), target (N), payment_count, contributing_apartments, collected, reversed_amount |
| `cashier_assignment_overview` | assignment_id | cashier_id, cashier_login, cashier_name, cashier_status, building_id, building_code, building_name, starts_on, ends_on (N), is_active (0/1), assigned_by, assigned_at, ended_by (N), ended_at (N), registration_request_id (N), note (N) |
| `cashier_active_buildings` | (cashier_id, building_id) | Chỉ các cặp đang hiệu lực hôm nay, CASHIER ACTIVE, tòa đang hoạt động |
| `cashier_registration_overview` | request_id | full_name, requested_login, phone (N), email (N), requested_building_id, building_code, building_name, note (N), submitted_at, status, reviewed_by (N), reviewer_name (N), reviewed_at (N), rejection_reason (N), account_id (N), account_status (N) |

## 5. API backend cần bổ sung hoặc thay đổi

Đây là đề xuất để nhóm duyệt. Các API giữ quy ước hiện hành: phiên cookie, CSRF cho thao tác ghi, `PageResult{items,page,size,total}`, lỗi `ApiError{code,message}`.

### 5.1. Tòa nhà (ADMIN)

- `GET /api/v1/buildings?active=` trả mảng `Building`.
- `POST /api/v1/buildings` nhận `{code, name, description}` và trả 201.
- `PATCH /api/v1/buildings/{id}` nhận `{name?, description?, active?}`. Không cho đổi `code`.
- `PATCH /api/v1/apartments/{id}` thêm `buildingId` (tùy chọn). `POST /apartments` nên gửi `buildingId` thay vì để trigger suy từ mã căn.

```json
// Building
{ "id": "1", "code": "A", "name": "Tòa A – Sao Mai", "description": null, "active": true,
  "apartmentCount": 24, "occupiedCount": 22, "vacantCount": 2, "reviewCount": 0 }
```

### 5.2. Đăng ký thủ quỹ

> Đã triển khai theo hợp đồng khác, xem [API.md](API.md). Phần dưới giữ đề xuất gốc để truy vết.

- `POST /api/v1/cashier-registrations` là API **công khai, không cần đăng nhập**. Vẫn cần CSRF, giới hạn tần suất và CAPTCHA.
  - Body: `{fullName, requestedLogin, phone?, email?, requestedBuildingId, note?}`.
  - Trả 201 `{id, status:"PENDING"}`.
  - Không trả về dữ liệu của người khác. Người đăng ký chưa đăng nhập được cho đến khi được duyệt.
- `GET /api/v1/cashier-registrations?status=&page=&size=` cho ADMIN, trả `PageResult<Registration>`.
- `POST /api/v1/cashier-registrations/{id}/approve` cho ADMIN.
  - Body: `{buildingId?}`.
  - Backend lấy mật khẩu ban đầu theo chính sách môi trường, ví dụ biến môi trường mật khẩu demo ở môi trường demo, rồi gọi `PasswordEncoder.encode`.
  - Chạy `UPDATE ... SET status='APPROVED', reviewed_by=:admin, approved_password_hash=:hash[, requested_building_id=:b] WHERE id=:id` trong `@Transactional`. Không INSERT tài khoản thủ công và không ghi audit trùng.
  - Trả 200 `Registration`, có `accountId`.
- `POST /api/v1/cashier-registrations/{id}/reject` cho ADMIN. Body `{reason}`, trả 200 `Registration`.

```json
// Registration
{ "id": "1", "fullName": "Đoàn Văn Sơn", "requestedLogin": "thuquy.son", "phone": "0901000004",
  "email": "thuquy.son@bluemoon.demo", "building": { "id": "3", "code": "C", "name": "Tòa C – Hoàng Hôn" },
  "note": "…", "submittedAt": "2026-11-28T01:30:00Z", "status": "APPROVED",
  "reviewer": { "id": "2", "displayName": "Trịnh Công Thành" }, "reviewedAt": "2026-12-02T02:30:00Z",
  "rejectionReason": null, "accountId": "7", "accountStatus": "ACTIVE" }
```

### 5.3. Phân công thủ quỹ (ADMIN)

- `GET /api/v1/cashier-assignments?cashierId=&buildingId=&active=` trả mảng `Assignment`.
- `POST /api/v1/cashier-assignments` nhận `{cashierId, buildingId, startsOn, note?}` và trả 201.
- `POST /api/v1/cashier-assignments/{id}/end` nhận `{endsOn, note?}` và trả 200. Không có API xóa.
- `GET /api/v1/me` của CASHIER thêm `buildings: [{id, code, name}]` lấy từ `cashier_active_buildings`.

```json
// Assignment
{ "id": "3", "cashier": { "id": "4", "login": "thuquy.hoa", "displayName": "Lê Thị Hòa", "status": "ACTIVE" },
  "building": { "id": "2", "code": "B", "name": "Tòa B – Bình Minh" }, "startsOn": "2026-01-01", "endsOn": null,
  "active": true, "assignedBy": "1", "assignedAt": "…", "endedBy": null, "endedAt": null,
  "registrationRequestId": null, "note": "Hỗ trợ tòa B giờ cao điểm" }
```

### 5.4. Kiểm tra phạm vi CASHIER (thay đổi API hiện có)

Mọi API CASHIER đọc hoặc ghi theo căn đều kiểm tra phạm vi ở service bằng truy vấn trong [mục 7 tài liệu thiết kế](SMART_DATABASE_DESIGN.md#7-phân-quyền-theo-tòa). Các API này gồm:

- `/apartments` (đọc, CASHIER);
- `/charges/{id}/payments`;
- `/payments` (đóng góp);
- `/contribution-household`;
- `/transactions` và phiếu thu;
- `/dashboard`.

Quy tắc:

- Danh sách được lọc theo `building_id IN (...)`.
- Đối tượng ngoài phạm vi trả 404 `OUT_OF_SCOPE`. Thao tác ghi ngoài phạm vi trả 403 `BUILDING_SCOPE_REQUIRED`.
- ADMIN không bị giới hạn.
- Hồi quy cần thêm ca CASHIER tòa A thu khoản tòa B (bị chặn) và CASHIER hai tòa (đọc được cả hai).

### 5.5. Căn hộ, nhân khẩu và quan hệ

- `GET /api/v1/apartments/{id}/profile` trả `ApartmentProfile`.
- `PATCH /api/v1/residents/{id}/relationship` cho ADMIN, nhận `{relationship}`. Backend đặt `relationship_head_id = households.head_resident_id` hiện tại, cùng `relationship_updated_at/by`, rồi ghi audit `UPDATE_RELATIONSHIP`. Không nhận `HEAD`: chủ hộ được xác lập qua API đổi chủ hộ hiện có.
- `GET /api/v1/households/{id}/relationship-review` trả các nhân khẩu có `needsReview = true`. Gọi sau khi đổi chủ hộ để ADMIN rà soát từng người.
- Bảng nhân khẩu hiện có thêm `relationship` và `effectiveRelationship`.

```json
// ApartmentProfile
{ "id": "10", "code": "A-401", "building": { "id": "1", "code": "A", "name": "Tòa A – Sao Mai" },
  "floor": 4, "areaM2": "68.50", "occupancyStatus": "OCCUPIED",
  "currentHousehold": { "id": "64", "label": "Hộ Vũ Thu Hà", "startedOn": "2026-11-15",
    "head": { "id": "120", "fullName": "Vũ Thu Hà" } },
  "counts": { "present": 3, "permanent": 3, "temporary": 0, "absent": 0 },
  "residents": [ { "id": "120", "code": "NK-DEMO-007-1", "fullName": "Vũ Thu Hà", "householdRole": "HEAD",
      "relationship": "HEAD", "effectiveRelationship": "HEAD", "needsReview": false,
      "residencyType": "PERMANENT", "effectiveStatus": "ARRIVAL" } ],
  "money": { "charged": "…", "paid": "…", "balance": "…", "contributed": "…" },
  "debtByPeriod": [ { "periodId": "3", "month": "2026-12", "periodStatus": "DRAFT",
      "charged": "…", "paid": "…", "balance": "…", "paymentStatus": "UNPAID" } ],
  "householdHistory": [ { "id": "65", "label": "Hộ Kiều Văn Thịnh", "startedOn": "2021-05-01", "endedOn": "2026-11-10" } ],
  "residencyEvents": "dùng GET hiện có theo nhân khẩu, phân trang",
  "transactions": "dùng /transactions?apartmentId=… (đã có), mỗi dòng thêm shortCode" }
```

### 5.6. Giao dịch và báo cáo

- **Đã triển khai (nhánh `feat/short-codes-and-launcher`):** mọi DTO giao dịch có `shortCode`, gồm kết quả ghi thu, `/payments/operations/{key}`, lịch sử theo khoản và quỹ, `/transactions`, chi tiết và phiếu in. Cột "Mã GD" của CSV là mã ngắn. `/transactions?search=` tìm theo `short_code`. Giao diện hiển thị `shortCode`; `receiptCode` vẫn còn trong JSON làm mã tham chiếu kỹ thuật.
- `GET /api/v1/reports/debt/buildings?month=YYYY-MM` trả mảng từ `building_period_debt`.
- `GET /api/v1/reports/collections/monthly?from=&to=` trả dữ liệu từ `monthly_collection_summary`.
- `GET /api/v1/reports/transactions/by-cashier?cashierId=&from=&to=` đọc từ `payment_ledger`.
- Ghi thu không đổi hợp đồng: `Idempotency-Key` UUID vẫn là khóa phục hồi, không thay bằng mã ngắn.

## 6. Mã lỗi từ trigger

Backend bắt `DataAccessException`, lấy phần `MESSAGE_TEXT` trước dấu `:` và ánh xạ như sau. Ghi log đầy đủ, chỉ trả thông báo tiếng Việt cho client.

| Mã trigger | HTTP | Code API đề xuất |
| --- | --- | --- |
| REGISTRATION_ALREADY_REVIEWED | 409 | REGISTRATION_ALREADY_REVIEWED |
| REGISTRATION_LOGIN_TAKEN | 409 | DUPLICATE_LOGIN |
| REGISTRATION_BUILDING_INACTIVE, ASSIGNMENT_BUILDING_INACTIVE | 409 | BUILDING_INACTIVE |
| REGISTRATION_REJECTION_REASON_REQUIRED | 400 | REJECTION_REASON_REQUIRED |
| REGISTRATION_SELF_REVIEW | 403 | SELF_REVIEW_FORBIDDEN |
| REGISTRATION_ADMIN_REQUIRED, ASSIGNMENT_ADMIN_REQUIRED | 403 | ADMIN_REQUIRED (lỗi lập trình nếu đã qua `@PreAuthorize`) |
| REGISTRATION_PASSWORD_HASH_REQUIRED, REGISTRATION_MUST_START_PENDING, REGISTRATION_ACCOUNT_IS_GENERATED, REGISTRATION_REVIEW_FIELDS_REQUIRE_DECISION, REGISTRATION_LOGIN_CHANGED_DURING_REVIEW, REGISTRATION_IDENTITY_READ_ONLY | 500 | Lỗi tích hợp backend, không phải lỗi người dùng |
| ASSIGNMENT_OVERLAP | 409 | ASSIGNMENT_OVERLAP |
| ASSIGNMENT_CASHIER_INVALID | 400 | INVALID_CASHIER |
| ASSIGNMENT_ALREADY_ENDED, ASSIGNMENT_HISTORY_READ_ONLY | 409 | ASSIGNMENT_READ_ONLY |
| APARTMENT_BUILDING_REQUIRED, APARTMENT_BUILDING_NOT_FOUND | 400 | INVALID_BUILDING |
| APARTMENT_TOWER_READ_ONLY | 500 | Lỗi tích hợp: sửa `building_id` |
| PAYMENT_IMMUTABLE, PAYMENT_HISTORY_READ_ONLY, PAYMENT_SHORT_CODE_IS_GENERATED | 409 / 500 | Giao dịch chỉ ghi thêm, sửa sai bằng bút toán đảo |
| PERIOD_FINALIZED, CHARGE_HISTORY_READ_ONLY | 409 | STALE_OR_FINALIZED_PERIOD (đã có) |
| FEE_RATE_IN_USE, FEE_TYPE_IN_USE | 409 | FEE_HISTORY_READ_ONLY |

## 7. Quan hệ dữ liệu cần nhớ khi tích hợp

- `apartments.building_id` là nguồn chuẩn của tòa. `tower` chỉ để hiển thị.
- Mỗi căn có tối đa một hộ đang mở (`households.ended_on IS NULL`). Mỗi hộ có tối đa một chủ hộ chưa xóa.
- Khoản phải thu giữ `household_id` của hộ tại thời điểm phát sinh. Khi căn đổi hộ, nợ cũ vẫn thuộc hộ cũ (ví dụ A-401 trong seed).
- Giao dịch thuộc đúng một trong hai loại: khoản bắt buộc (`charge_id`, mã PT) hoặc quỹ (`campaign_id`, mã DG). Đóng góp không bao giờ được cộng vào công nợ.
- Số đã thu chỉ tính các giao dịch chưa có `payment_reversals`. Lịch sử vẫn hiển thị giao dịch đã đảo.
- Phạm vi của thủ quỹ được xác định theo ngày hiện tại. Giao dịch cũ không phụ thuộc phân công hiện tại.
