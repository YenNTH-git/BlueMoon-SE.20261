-- BlueMoon demo seed for schema V17: a fictional 3-building apartment complex.
-- Every name, phone number, e-mail and amount is made up. Never run on real data.
--
-- Contents: 3 buildings (A, B, C) x 8 floors x 3 units = 72 apartments, occupied, vacant,
-- one pending review and two with moved-out households; ~190 residents with relationships
-- to the head, permanent / temporary stay / temporary absence; 2 ADMIN + 5 CASHIER
-- accounts assigned per building (one cashier covers B and C, one locked cashier with an
-- ended assignment); cashier registration requests PENDING / APPROVED / REJECTED (the
-- approved one is provisioned by the V13 trigger); fees DV (area) and QL (flat) with a
-- price change; periods 2026-10 and 2026-11 finalized, 2026-12 collecting; unpaid,
-- partially and fully paid apartments, a reversed payment, split payments; one closed and
-- two open campaigns. Payments get PT/DG short codes from the V15 trigger.
--
-- Safety: the procedure refuses to run unless
--   * Flyway reached V17 and an ACTIVE ADMIN exists (bootstrap the backend first),
--   * the schema has no buildings, apartments, fees, periods, campaigns or requests,
--   * @bluemoon_demo_confirm equals the current schema name,
--   * @bluemoon_demo_password_hash holds a {bcrypt} hash.
-- Everything runs in one transaction and is rolled back on any error.
--
-- Run as a MySQL user allowed to create routines (e.g. root), from the mysql client:
--   1. .\scripts\New-BlueMoonDemoPasswordSql.ps1     (prints SET @bluemoon_demo_password_hash = ...;)
--   2. mysql> USE bluemoon_demo;
--      mysql> <paste the SET line>
--      mysql> SET @bluemoon_demo_confirm = 'bluemoon_demo';
--      mysql> source D:/BlueMoon-SE.20261/scripts/seed-demo.sql
-- Afterwards every ACTIVE or LOCKED account in the schema (including the bootstrap ADMIN)
-- uses the demo password. Locked accounts stay locked.

SET NAMES utf8mb4;
-- Literal timestamps below are Vietnam local time.
SET time_zone = '+07:00';

DROP PROCEDURE IF EXISTS bluemoon_seed_demo;

DELIMITER $$
CREATE PROCEDURE bluemoon_seed_demo()
BEGIN
  DECLARE v_admin BIGINT;
  DECLARE v_admin2 BIGINT;
  DECLARE v_lan BIGINT;
  DECLARE v_minh BIGINT;
  DECLARE v_hoa BIGINT;
  DECLARE v_cu BIGINT;
  DECLARE v_ba BIGINT;
  DECLARE v_bb BIGINT;
  DECLARE v_bc BIGINT;
  DECLARE v_dv BIGINT;
  DECLARE v_ql BIGINT;
  DECLARE v_request BIGINT;
  DECLARE v_warning TEXT DEFAULT 'Căn cần rà soát hoặc không có hộ cư trú hiệu lực.';
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  -- ---------------------------------------------------------------- guards
  IF DATABASE() IS NULL OR CONVERT(COALESCE(@bluemoon_demo_confirm, '') USING utf8mb4) <> DATABASE() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: run USE <demo schema>; then SET @bluemoon_demo_confirm = ''<demo schema>'';';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                 WHERE table_schema = DATABASE() AND table_name = 'cashier_registration_requests')
     OR NOT EXISTS (SELECT 1 FROM information_schema.views
                 WHERE table_schema = DATABASE() AND table_name = 'apartment_profiles') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: schema is older than V17. Start the current backend once so Flyway migrates it.';
  END IF;
  SELECT MIN(id) INTO v_admin FROM accounts
  WHERE role = 'ADMIN' AND status = 'ACTIVE' AND deleted_at IS NULL;
  IF v_admin IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: no active ADMIN. Start the backend once with BLUEMOON_BOOTSTRAP_ADMIN=true.';
  END IF;
  IF EXISTS (SELECT 1 FROM buildings) OR EXISTS (SELECT 1 FROM apartments)
      OR EXISTS (SELECT 1 FROM fee_types WHERE code NOT IN ('PARKING-CAR', 'PARKING-MOTORBIKE',
        'UTILITY-ELECTRICITY', 'UTILITY-WATER', 'UTILITY-INTERNET'))
      OR EXISTS (SELECT 1 FROM billing_periods) OR EXISTS (SELECT 1 FROM campaigns)
      OR EXISTS (SELECT 1 FROM payments) OR EXISTS (SELECT 1 FROM cashier_registration_requests) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: schema already has data. Create a new empty demo schema instead.';
  END IF;
  -- An unset user variable is a binary NULL, so compare a utf8mb4 copy.
  IF COALESCE(REGEXP_LIKE(CONVERT(COALESCE(@bluemoon_demo_password_hash, '') USING utf8mb4),
                          '^[{]bcrypt[}][$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$', 'c'), 0) = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: set @bluemoon_demo_password_hash from scripts/New-BlueMoonDemoPasswordSql.ps1 first.';
  END IF;

  -- ------------------------------------------------------- staging tables
  DROP TEMPORARY TABLE IF EXISTS seed_units, seed_people, seed_plan, seed_payments;
  CREATE TEMPORARY TABLE seed_units (
    i INT PRIMARY KEY, letter CHAR(1) NOT NULL, floor INT NOT NULL, unit INT NOT NULL,
    code VARCHAR(32) NOT NULL, area DECIMAL(10,2) NOT NULL, occupancy VARCHAR(16) NULL,
    members INT NOT NULL, tenant BOOLEAN NOT NULL, apartment_id BIGINT NULL
  );
  CREATE TEMPORARY TABLE seed_people (
    resident_code VARCHAR(40) PRIMARY KEY, i INT NOT NULL, m INT NOT NULL, household_id BIGINT NOT NULL,
    full_name VARCHAR(150) NOT NULL, phone VARCHAR(16) NULL, household_role VARCHAR(16) NOT NULL,
    residency_type VARCHAR(16) NOT NULL, verification VARCHAR(16) NOT NULL, relationship VARCHAR(16) NOT NULL,
    current_status VARCHAR(32) NOT NULL
  );
  CREATE TEMPORARY TABLE seed_plan (
    charge_id BIGINT PRIMARY KEY, i INT NOT NULL, letter CHAR(1) NOT NULL, apartment_id BIGINT NOT NULL,
    month INT NOT NULL, billing_month DATE NOT NULL, fee VARCHAR(8) NOT NULL, amount DECIMAL(18,0) NOT NULL,
    plan VARCHAR(8) NOT NULL, payer VARCHAR(150) NOT NULL, content VARCHAR(150) NOT NULL, code VARCHAR(32) NOT NULL
  );
  CREATE TEMPORARY TABLE seed_payments (
    operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    charge_id BIGINT NULL, campaign_id BIGINT NULL, apartment_id BIGINT NOT NULL,
    amount DECIMAL(18,0) NOT NULL, received_at TIMESTAMP(6) NOT NULL, recorded_by BIGINT NOT NULL,
    payer_name VARCHAR(150) NOT NULL, method VARCHAR(16) NOT NULL, note VARCHAR(500) NULL,
    content_snapshot VARCHAR(150) NOT NULL, apartment_code_snapshot VARCHAR(32) NOT NULL
  );

  START TRANSACTION;

  -- ------------------------------------------------------------ accounts
  INSERT INTO accounts (login, password_hash, display_name, contact, role, status, created_by) VALUES
    ('bqt.thanh',   @bluemoon_demo_password_hash, 'Trịnh Công Thành', 'bqt.thanh@bluemoon.demo', 'ADMIN',   'ACTIVE', v_admin),
    ('thuquy.lan',  @bluemoon_demo_password_hash, 'Nguyễn Thị Lan',   '0901000001',              'CASHIER', 'ACTIVE', v_admin),
    ('thuquy.minh', @bluemoon_demo_password_hash, 'Trần Văn Minh',    '0901000002',              'CASHIER', 'ACTIVE', v_admin),
    ('thuquy.hoa',  @bluemoon_demo_password_hash, 'Lê Thị Hòa',       'thuquy.hoa@bluemoon.demo','CASHIER', 'ACTIVE', v_admin),
    ('thuquy.cu',   @bluemoon_demo_password_hash, 'Phạm Thu Hằng',    '0901000003',              'CASHIER', 'LOCKED', v_admin);
  SELECT id INTO v_admin2 FROM accounts WHERE login = 'bqt.thanh';
  SELECT id INTO v_lan FROM accounts WHERE login = 'thuquy.lan';
  SELECT id INTO v_minh FROM accounts WHERE login = 'thuquy.minh';
  SELECT id INTO v_hoa FROM accounts WHERE login = 'thuquy.hoa';
  SELECT id INTO v_cu FROM accounts WHERE login = 'thuquy.cu';

  -- ----------------------------------------------------------- buildings
  INSERT INTO buildings (code, name, description) VALUES
    ('A', 'Tòa A – Sao Mai',  'Tòa phía Đông, 8 tầng ở, 3 căn mỗi tầng'),
    ('B', 'Tòa B – Bình Minh','Tòa trung tâm, có sảnh sinh hoạt cộng đồng'),
    ('C', 'Tòa C – Hoàng Hôn','Tòa phía Tây, gần bãi đỗ xe');
  SELECT id INTO v_ba FROM buildings WHERE code = 'A';
  SELECT id INTO v_bb FROM buildings WHERE code = 'B';
  SELECT id INTO v_bc FROM buildings WHERE code = 'C';

  -- ---------------------------------------------------------- apartments
  -- i = 1..72; floors 2..9; units 01..03. Every 9th unit is vacant, unit 50 awaits review.
  -- Unit 18 is vacant after its household moved out; unit 7 changed households in November.
  -- Every 11th occupied unit is rented by a tenant household.
  INSERT INTO seed_units (i, letter, floor, unit, code, area, occupancy, members, tenant)
  WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 72)
  SELECT i,
         ELT(1 + (i - 1) DIV 24, 'A', 'B', 'C'),
         2 + MOD(i - 1, 24) DIV 3,
         1 + MOD(i - 1, 3),
         CONCAT(ELT(1 + (i - 1) DIV 24, 'A', 'B', 'C'), '-', 2 + MOD(i - 1, 24) DIV 3, LPAD(1 + MOD(i - 1, 3), 2, '0')),
         ELT(1 + MOD(i - 1, 3), 68.50, 75.20, 96.80) + ((i - 1) DIV 24) * 2.50,
         CASE WHEN MOD(i, 9) = 0 THEN 'VACANT' WHEN i = 50 THEN NULL ELSE 'OCCUPIED' END,
         1 + MOD(i * 7 + 3, 5),
         MOD(i, 11) = 0
  FROM n;

  INSERT INTO apartments (code, building_id, floor, area_m2, active, occupancy_status)
  SELECT u.code, ELT(1 + (u.i - 1) DIV 24, v_ba, v_bb, v_bc), u.floor, u.area,
         u.occupancy IS NULL OR u.occupancy = 'OCCUPIED', u.occupancy
  FROM seed_units u ORDER BY u.i;
  UPDATE seed_units u JOIN apartments a ON a.code = u.code SET u.apartment_id = a.id;

  -- ---------------------------------------------------------- households
  -- Current households; two former households (units 7 and 18) keep their history.
  INSERT INTO households (apartment_id, label, started_on, ended_on)
  SELECT u.apartment_id, 'Hộ', IF(u.i = 7, DATE '2026-11-15', DATE '2020-02-01' + INTERVAL MOD(u.i * 53, 1900) DAY), NULL
  FROM seed_units u WHERE u.occupancy = 'OCCUPIED' ORDER BY u.i;
  INSERT INTO households (apartment_id, label, started_on, ended_on)
  SELECT u.apartment_id, 'Hộ', IF(u.i = 7, DATE '2021-05-01', DATE '2022-03-01'),
         IF(u.i = 7, DATE '2026-11-10', DATE '2026-09-30')
  FROM seed_units u WHERE u.i IN (7, 18) ORDER BY u.i;

  -- ----------------------------------------------------------- residents
  -- Member m of household i: 1 head, 2 spouse, 3-4 children (or sibling/grandchild),
  -- 5 parent/grandparent of the head. Tenant households: head + co-tenants.
  INSERT INTO seed_people (resident_code, i, m, household_id, full_name, phone, household_role,
                           residency_type, verification, relationship, current_status)
  WITH RECURSIVE mm (m) AS (SELECT 1 UNION ALL SELECT m + 1 FROM mm WHERE m < 5),
  names AS (
    SELECT u.*, h.id AS household_id, mm.m,
      ELT(1 + MOD(u.i * 3, 14), 'Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô') AS sur,
      ELT(1 + MOD(u.i * 5 + 3, 14), 'Lương','Đinh','Mai','Tạ','Trương','Lâm','Kiều','Quách','Doãn','Cao','Hà','Tô','Từ','Lý') AS sur2,
      ELT(1 + MOD(u.i * 3 + mm.m, 14), 'Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô') AS sur_other,
      ELT(1 + MOD(u.i + mm.m * 5, 12), 'Văn An','Minh Bảo','Quốc Cường','Đức Dũng','Hoàng Giang','Văn Hải',
          'Trung Hiếu','Gia Khang','Thành Long','Đình Nam','Hữu Phúc','Anh Tuấn') AS male,
      ELT(1 + MOD(u.i + mm.m * 7, 12), 'Thị Bích','Ngọc Châu','Thu Hà','Thị Hạnh','Mai Hương','Thanh Lan',
          'Thị Linh','Kim Ngân','Phương Thảo','Thị Trang','Hồng Vân','Hải Yến') AS female,
      ELT(1 + MOD(u.i, 6), 'Văn Thọ','Đình Khải','Thị Nhàn','Văn Lộc','Thị Tâm','Hữu Đức') AS elder,
      MOD(u.i, 5) = 2 AS head_female
    FROM seed_units u
    JOIN households h ON h.apartment_id = u.apartment_id AND h.ended_on IS NULL
    JOIN mm ON mm.m <= u.members
  )
  SELECT CONCAT('NK-DEMO-', LPAD(i, 3, '0'), '-', m), i, m, household_id,
         CASE
           WHEN tenant AND m > 1 THEN CONCAT(sur_other, ' ', IF(MOD(m, 2) = 0, female, male))
           WHEN m = 1 THEN CONCAT(sur, ' ', IF(head_female, female, male))
           WHEN m = 2 THEN CONCAT(sur2, ' ', IF(head_female, male, female))
           WHEN m = 5 THEN CONCAT(sur, ' ', elder)
           ELSE CONCAT(sur, ' ', IF(MOD(i + m, 2) = 0, male, female))
         END,
         IF(m <= 2 OR tenant, CONCAT('0900', LPAD(i, 3, '0'), LPAD(m, 3, '0')), NULL),
         CASE WHEN m = 1 THEN 'HEAD' WHEN tenant THEN 'TENANT' ELSE 'MEMBER' END,
         IF(tenant OR (m = 4 AND MOD(i, 10) = 3), 'TEMPORARY', 'PERMANENT'),
         IF(MOD(i, 7) = 0 AND m > 1, 'PENDING', 'VERIFIED'),
         CASE
           WHEN m = 1 THEN 'HEAD'
           WHEN tenant THEN 'TENANT'
           WHEN MOD(i, 13) = 0 THEN 'UNKNOWN'   -- legacy-style record awaiting ADMIN review
           WHEN m = 2 THEN 'SPOUSE'
           WHEN m = 3 THEN 'CHILD'
           WHEN m = 4 THEN CASE WHEN MOD(i, 9) = 4 THEN 'SIBLING' WHEN MOD(i, 6) = 1 THEN 'GRANDCHILD' ELSE 'CHILD' END
           ELSE IF(MOD(i, 4) = 3, 'GRANDPARENT', 'PARENT')
         END,
         'RECORDED'
  FROM names;

  -- Former households: unit 7 (2 people, left 2026-11-10) and unit 18 (3 people, left 2026-09-30).
  INSERT INTO seed_people (resident_code, i, m, household_id, full_name, phone, household_role,
                           residency_type, verification, relationship, current_status)
  SELECT CONCAT('NK-DEMO-', LPAD(u.i, 3, '0'), '-OLD', v.m), u.i, v.m, h.id, v.full_name, NULL,
         'MEMBER', 'PERMANENT', 'VERIFIED', 'UNKNOWN', 'DEPARTURE'
  FROM seed_units u
  JOIN households h ON h.apartment_id = u.apartment_id AND h.ended_on IS NOT NULL
  JOIN (SELECT 7 AS i, 1 AS m, 'Kiều Văn Thịnh' AS full_name UNION ALL SELECT 7, 2, 'Lý Thị Mận'
        UNION ALL SELECT 18, 1, 'Giáp Văn Hùng' UNION ALL SELECT 18, 2, 'Tô Thị Duyên'
        UNION ALL SELECT 18, 3, 'Giáp Minh Khôi') v ON v.i = u.i;

  INSERT INTO residents (household_id, full_name, current_status, resident_code, phone,
                         household_role, residency_type, verification_status, relationship_to_head)
  SELECT household_id, full_name, current_status, resident_code, phone, household_role, residency_type,
         verification, IF(relationship = 'TENANT', 'TENANT', 'UNKNOWN')
  FROM seed_people ORDER BY i, household_id, m;

  UPDATE households h
  JOIN residents r ON r.household_id = h.id AND r.household_role = 'HEAD' AND r.deleted_at IS NULL
  SET h.head_resident_id = r.id, h.label = CONCAT('Hộ ', r.full_name);
  UPDATE households h
  JOIN (SELECT household_id, MIN(id) AS first_id FROM residents GROUP BY household_id) f ON f.household_id = h.id
  JOIN residents r ON r.id = f.first_id
  SET h.label = CONCAT('Hộ ', r.full_name)
  WHERE h.ended_on IS NOT NULL;

  -- Relationships are recorded against the current head (V14 anchor).
  UPDATE residents r
  JOIN seed_people p ON p.resident_code = r.resident_code
  JOIN households h ON h.id = r.household_id
  SET r.relationship_to_head = p.relationship,
      r.relationship_head_id = IF(p.relationship IN ('UNKNOWN', 'TENANT'), NULL, h.head_resident_id),
      r.relationship_updated_at = '2026-11-20 09:00:00',
      r.relationship_updated_by = v_admin
  WHERE p.relationship NOT IN ('UNKNOWN', 'TENANT');

  -- Unit 20 changed its head to the spouse; the others now show NEEDS_REVIEW in the view.
  UPDATE residents r JOIN seed_people p ON p.resident_code = r.resident_code
  SET r.household_role = 'MEMBER' WHERE p.i = 20 AND p.m = 1;
  UPDATE residents r JOIN seed_people p ON p.resident_code = r.resident_code
  SET r.household_role = 'HEAD' WHERE p.i = 20 AND p.m = 2;
  UPDATE households h JOIN residents r ON r.household_id = h.id AND r.household_role = 'HEAD' AND r.deleted_at IS NULL
  JOIN seed_people p ON p.resident_code = r.resident_code AND p.i = 20
  SET h.head_resident_id = r.id;

  -- ---------------------------------------------------- residency events
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, IF(p.relationship = 'TENANT' OR (p.m = 1 AND u.tenant), 'TEMP_STAY', 'ARRIVAL'),
         h.started_on,
         IF(p.relationship = 'TENANT' OR (p.m = 1 AND u.tenant), DATE '2027-12-31', NULL),
         TIMESTAMP(h.started_on) + INTERVAL 10 HOUR, v_admin
  FROM residents r
  JOIN seed_people p ON p.resident_code = r.resident_code
  JOIN households h ON h.id = r.household_id
  JOIN seed_units u ON u.i = p.i;
  -- Departures of the former households.
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, 'DEPARTURE', h.ended_on, NULL, TIMESTAMP(h.ended_on) + INTERVAL 15 HOUR, v_admin
  FROM residents r JOIN households h ON h.id = r.household_id WHERE h.ended_on IS NOT NULL;
  -- Children studying away (temporary absence in effect).
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, 'TEMP_ABSENCE', DATE '2026-09-05', DATE '2027-06-30', '2026-09-04 16:00:00', v_admin
  FROM residents r JOIN seed_people p ON p.resident_code = r.resident_code
  WHERE p.m = 3 AND MOD(p.i, 8) = 1 AND p.relationship <> 'TENANT';
  -- Relatives on temporary stay (TEMPORARY residents in permanent households).
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, 'TEMP_STAY', DATE '2026-08-01', DATE '2027-01-31', '2026-08-01 09:00:00', v_admin
  FROM residents r JOIN seed_people p ON p.resident_code = r.resident_code
  WHERE p.m = 4 AND MOD(p.i, 10) = 3 AND p.relationship <> 'TENANT';
  -- A past, already finished absence.
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, 'TEMP_ABSENCE', DATE '2026-03-01', DATE '2026-04-15', '2026-02-28 11:00:00', v_admin
  FROM residents r JOIN seed_people p ON p.resident_code = r.resident_code
  WHERE p.m = 2 AND MOD(p.i, 12) = 5 AND p.relationship <> 'TENANT';

  -- -------------------------------------------- cashier scope by building
  INSERT INTO cashier_building_assignments (cashier_id, building_id, starts_on, ends_on, assigned_by, assigned_at,
                                            ended_by, ended_at, note) VALUES
    (v_cu,   v_ba, '2025-01-01', '2026-10-31', v_admin, '2024-12-28 09:00:00', v_admin, '2026-10-31 17:00:00',
     'Nghỉ việc, bàn giao tòa A cho thủ quỹ Lan'),
    (v_lan,  v_ba, '2026-11-01', NULL, v_admin, '2026-10-30 10:00:00', NULL, NULL, 'Nhận bàn giao tòa A'),
    (v_minh, v_bb, '2025-06-01', NULL, v_admin, '2025-05-28 09:00:00', NULL, NULL, NULL),
    (v_hoa,  v_bb, '2026-01-01', NULL, v_admin, '2025-12-29 09:00:00', NULL, NULL, 'Hỗ trợ tòa B giờ cao điểm'),
    (v_hoa,  v_bc, '2026-01-01', NULL, v_admin, '2025-12-29 09:00:00', NULL, NULL, NULL);

  -- --------------------------------------- cashier registration requests
  INSERT INTO cashier_registration_requests (full_name, requested_login, phone, email, requested_building_id, note, submitted_at)
  VALUES
    ('Đoàn Văn Sơn',   'thuquy.son',    '0901000004', 'thuquy.son@bluemoon.demo', v_bc, 'Đã làm thủ quỹ tòa nhà khác 2 năm', '2026-11-28 08:30:00'),
    ('Vương Thị Mai',  'ungvien.mai',   '0901000005', NULL,                       v_ba, 'Có thể làm ca tối',                  '2026-12-05 19:10:00'),
    ('Châu Minh Tùng', 'ungvien.tung',  NULL,         'ungvien.tung@bluemoon.demo',v_bc, NULL,                                '2026-12-07 07:45:00'),
    ('Hứa Văn Khoa',   'ungvien.khoa',  '0901000006', NULL,                       v_bb, 'Đăng ký hộ người quen',              '2026-11-20 14:00:00');
  -- Approval goes through the V13 trigger exactly like the backend will: one UPDATE.
  SELECT id INTO v_request FROM cashier_registration_requests WHERE requested_login = 'thuquy.son';
  UPDATE cashier_registration_requests
  SET status = 'APPROVED', reviewed_by = v_admin2, reviewed_at = '2026-12-02 09:30:00',
      approved_password_hash = @bluemoon_demo_password_hash
  WHERE id = v_request;
  UPDATE cashier_registration_requests
  SET status = 'REJECTED', reviewed_by = v_admin, reviewed_at = '2026-11-21 10:00:00',
      rejection_reason = 'Người đăng ký không thuộc danh sách nhân sự được ban quản trị đề cử.'
  WHERE requested_login = 'ungvien.khoa';

  -- ---------------------------------------------------------------- fees
  INSERT INTO fee_types (code, name, nature, active, description, unit, calculation_type) VALUES
    ('DV', 'Phí dịch vụ chung cư', 'MANDATORY', TRUE,
     'Vệ sinh khu vực chung, an ninh, vận hành thang máy. Biểu phí demo, cần đối chiếu BRS.', 'đồng/m²/tháng', 'AREA'),
    ('QL', 'Phí quản lý vận hành', 'MANDATORY', TRUE,
     'Chi phí ban quản lý và bảo trì định kỳ. Biểu phí demo, cần đối chiếu BRS.', 'đồng/căn/tháng', 'FLAT');
  SELECT id INTO v_dv FROM fee_types WHERE code = 'DV';
  SELECT id INTO v_ql FROM fee_types WHERE code = 'QL';
  INSERT INTO fee_rates (fee_type_id, effective_month, unit_price, reason, created_by) VALUES
    (v_dv, '2026-01-01',   4500, 'Giá ban đầu', v_admin),
    (v_dv, '2026-11-01',   5000, 'Điều chỉnh theo nghị quyết hội nghị nhà chung cư tháng 10/2026', v_admin),
    (v_ql, '2026-01-01', 100000, 'Giá ban đầu', v_admin);

  -- ------------------------------------------------------------- periods
  -- Charges are generated while periods are DRAFT, then October/November are finalized
  -- (V16 forbids adding charges to a finalized period).
  INSERT INTO billing_periods (billing_month, status, revision, generation_warnings) VALUES
    ('2026-10-01', 'DRAFT', 1, v_warning), ('2026-11-01', 'DRAFT', 1, v_warning), ('2026-12-01', 'DRAFT', 0, v_warning);

  INSERT INTO charges (period_id, apartment_id, household_id, fee_type_id, fee_rate_id, area_snapshot,
                       quantity_snapshot, rate_snapshot, fee_name_snapshot, amount, head_name_snapshot,
                       household_label_snapshot, fee_unit_snapshot)
  SELECT p.id, a.id, h.id, f.id, fr.id, a.area_m2, q.quantity, fr.unit_price, f.name,
         ROUND(q.quantity * fr.unit_price, 0),
         COALESCE(head.full_name, (SELECT r.full_name FROM residents r WHERE r.household_id = h.id ORDER BY r.id LIMIT 1)),
         h.label, f.unit
  FROM billing_periods p
  JOIN households h ON h.started_on <= p.billing_month AND (h.ended_on IS NULL OR h.ended_on >= p.billing_month)
  JOIN apartments a ON a.id = h.apartment_id
  JOIN fee_types f ON f.nature = 'MANDATORY' AND f.calculation_type IN ('AREA', 'FLAT')
  JOIN fee_rates fr ON fr.fee_type_id = f.id AND fr.effective_month =
       (SELECT MAX(x.effective_month) FROM fee_rates x WHERE x.fee_type_id = f.id AND x.effective_month <= p.billing_month)
  JOIN LATERAL (SELECT CASE WHEN f.calculation_type = 'FLAT' THEN 1.00 ELSE a.area_m2 END AS quantity) q
  LEFT JOIN residents head ON head.id = h.head_resident_id
  ORDER BY p.id, a.id, f.id;

  INSERT INTO billing_generation_issues (period_id, apartment_code, fee_name, issue_code, message, requires_confirmation)
  SELECT p.id, a.code, NULL,
         IF(a.occupancy_status IS NULL, 'RESIDENCY_REVIEW', 'VACANT'),
         IF(a.occupancy_status IS NULL, v_warning, 'Căn trống.'),
         a.occupancy_status IS NULL
  FROM billing_periods p
  JOIN apartments a ON NOT EXISTS (
      SELECT 1 FROM households h WHERE h.apartment_id = a.id AND h.started_on <= p.billing_month
        AND (h.ended_on IS NULL OR h.ended_on >= p.billing_month))
  ORDER BY p.id, a.occupancy_status IS NULL DESC, a.id;

  UPDATE billing_periods SET status = 'FINALIZED', finalized_by = v_admin,
         finalized_at = IF(billing_month = '2026-10-01', TIMESTAMP '2026-11-03 17:00:00', TIMESTAMP '2026-12-02 17:00:00')
  WHERE billing_month IN ('2026-10-01', '2026-11-01');

  -- ------------------------------------------------------------ payments
  -- Plan per apartment and month (i = unit number):
  --   Oct: i%6=0 unpaid, i%10=5 partial, else full (i%7=3 pays DV in two installments)
  --   Nov: i%3=0 full, i%3=1 partial, else unpaid
  --   Dec: i%4=0 full, i%4=1 partial, else unpaid
  -- partial = QL in full + half of DV.
  INSERT INTO seed_plan (charge_id, i, letter, apartment_id, month, billing_month, fee, amount, plan, payer, content, code)
  SELECT c.id, u.i, u.letter, a.id, MONTH(p.billing_month), p.billing_month, f.code, c.amount,
         CASE MONTH(p.billing_month)
           WHEN 10 THEN CASE WHEN MOD(u.i, 6) = 0 THEN 'UNPAID' WHEN MOD(u.i, 10) = 5 THEN 'PARTIAL' ELSE 'FULL' END
           WHEN 11 THEN ELT(1 + MOD(u.i, 3), 'FULL', 'PARTIAL', 'UNPAID')
           ELSE ELT(1 + MOD(u.i, 4), 'FULL', 'PARTIAL', 'UNPAID', 'UNPAID')
         END,
         c.head_name_snapshot, c.fee_name_snapshot, a.code
  FROM charges c
  JOIN billing_periods p ON p.id = c.period_id
  JOIN fee_types f ON f.id = c.fee_type_id
  JOIN apartments a ON a.id = c.apartment_id
  JOIN seed_units u ON u.apartment_id = a.id
  -- The former household of unit 7 left owing November.
  WHERE NOT (u.i = 7 AND MONTH(p.billing_month) = 11);

  -- Collector: the cashier assigned to the building in that month. MySQL cannot open a
  -- temporary table twice in one statement, so each payment shape is a separate INSERT.
  -- 1) Full amount: QL always, DV when FULL and not split.
  INSERT INTO seed_payments (operation_id, charge_id, apartment_id, amount, received_at, recorded_by,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot)
  SELECT UUID(), s.charge_id, s.apartment_id, s.amount,
         TIMESTAMP(s.billing_month) + INTERVAL IF(s.month = 12, MOD(s.i, 6), 2 + MOD(s.i * 7, 18)) DAY
           + INTERVAL (8 + MOD(s.i, 9)) HOUR + INTERVAL IF(s.fee = 'QL', 20, 0) MINUTE,
         CASE s.letter WHEN 'A' THEN IF(s.month <= 10, v_cu, v_lan)
                       WHEN 'B' THEN IF(MOD(s.i, 2) = 0, v_minh, v_hoa) ELSE v_hoa END,
         s.payer, IF(MOD(s.i, 2) = 0, 'TRANSFER', 'CASH'), IF(MOD(s.i, 2) = 0, 'Chuyển khoản ngân hàng', NULL),
         s.content, s.code
  FROM seed_plan s
  WHERE (s.plan = 'FULL' AND NOT (s.fee = 'DV' AND s.month = 10 AND MOD(s.i, 7) = 3))
     OR (s.plan = 'PARTIAL' AND s.fee = 'QL');
  -- 2) Half of DV for partial payers, and the first installment of split payers.
  INSERT INTO seed_payments (operation_id, charge_id, apartment_id, amount, received_at, recorded_by,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot)
  SELECT UUID(), s.charge_id, s.apartment_id, ROUND(s.amount / 2, -3),
         TIMESTAMP(s.billing_month) + INTERVAL IF(s.month = 12, MOD(s.i, 6), 2 + MOD(s.i * 7, 18)) DAY
           + INTERVAL (8 + MOD(s.i, 9)) HOUR,
         CASE s.letter WHEN 'A' THEN IF(s.month <= 10, v_cu, v_lan)
                       WHEN 'B' THEN IF(MOD(s.i, 2) = 0, v_minh, v_hoa) ELSE v_hoa END,
         s.payer, IF(MOD(s.i, 2) = 0, 'TRANSFER', 'CASH'), IF(s.plan = 'PARTIAL', 'Nộp trước một phần', 'Đợt 1/2'),
         s.content, s.code
  FROM seed_plan s
  WHERE s.fee = 'DV' AND (s.plan = 'PARTIAL' OR (s.plan = 'FULL' AND s.month = 10 AND MOD(s.i, 7) = 3));
  -- 3) Second installment of split payers.
  INSERT INTO seed_payments (operation_id, charge_id, apartment_id, amount, received_at, recorded_by,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot)
  SELECT UUID(), s.charge_id, s.apartment_id, s.amount - ROUND(s.amount / 2, -3),
         TIMESTAMP(s.billing_month) + INTERVAL (7 + MOD(s.i * 7, 18)) DAY + INTERVAL (8 + MOD(s.i, 9)) HOUR,
         CASE s.letter WHEN 'A' THEN IF(s.month <= 10, v_cu, v_lan)
                       WHEN 'B' THEN IF(MOD(s.i, 2) = 0, v_minh, v_hoa) ELSE v_hoa END,
         s.payer, IF(MOD(s.i, 2) = 0, 'TRANSFER', 'CASH'), 'Đợt 2/2', s.content, s.code
  FROM seed_plan s
  WHERE s.fee = 'DV' AND s.plan = 'FULL' AND s.month = 10 AND MOD(s.i, 7) = 3;

  -- ----------------------------------------------------------- campaigns
  INSERT INTO campaigns (fee_type_id, title, purpose, target, start_on, end_on, status, created_at, closed_at) VALUES
    (NULL, 'Quỹ khuyến học năm học 2026–2027', 'Trao học bổng cho con em cư dân có thành tích tốt',
     15000000, '2026-08-01', '2026-09-30', 'CLOSED', '2026-07-28 09:00:00', '2026-10-01 00:05:00'),
    (NULL, 'Ủng hộ đồng bào vùng lũ miền Trung', 'Hỗ trợ nhu yếu phẩm cho các hộ bị ảnh hưởng bởi lũ',
     30000000, '2026-11-10', '2026-12-31', 'OPEN', '2026-11-09 15:00:00', NULL),
    (NULL, 'Trang trí Tết Đinh Mùi 2027', 'Mua hoa, đèn và trang trí sảnh các tòa dịp Tết',
     10000000, '2026-12-01', '2027-01-20', 'OPEN', '2026-11-30 10:00:00', NULL);

  INSERT INTO seed_payments (operation_id, campaign_id, apartment_id, amount, received_at, recorded_by,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot)
  SELECT UUID(), x.campaign_id, x.apartment_id, x.amount, x.received_at,
         CASE x.letter WHEN 'A' THEN IF(MONTH(x.received_at) <= 10, v_cu, v_lan)
                       WHEN 'B' THEN IF(MOD(x.i, 2) = 0, v_minh, v_hoa) ELSE v_hoa END,
         x.payer, IF(MOD(x.i, 3) = 0, 'TRANSFER', 'CASH'), NULL, x.title, x.code
  FROM (
    SELECT cp.id AS campaign_id, cp.title, u.i, u.letter, a.id AS apartment_id, a.code, head.full_name AS payer,
           CASE cp.start_on WHEN '2026-08-01' THEN 200000 + MOD(u.i, 3) * 100000
                            WHEN '2026-11-10' THEN ELT(1 + MOD(u.i, 3), 500000, 300000, 1000000)
                            ELSE 200000 END AS amount,
           CASE cp.start_on WHEN '2026-08-01' THEN TIMESTAMP('2026-08-03') + INTERVAL MOD(u.i * 5, 55) DAY
                            WHEN '2026-11-10' THEN TIMESTAMP('2026-11-11') + INTERVAL MOD(u.i * 5, 25) DAY
                            ELSE TIMESTAMP('2026-12-01') + INTERVAL MOD(u.i, 6) DAY END
             + INTERVAL (9 + MOD(u.i, 8)) HOUR AS received_at
    FROM campaigns cp
    JOIN households h ON h.started_on <= cp.start_on AND h.ended_on IS NULL
    JOIN apartments a ON a.id = h.apartment_id
    JOIN seed_units u ON u.apartment_id = a.id
    JOIN residents head ON head.id = h.head_resident_id
    WHERE (cp.start_on = '2026-08-01' AND MOD(u.i, 2) = 1)
       OR (cp.start_on = '2026-11-10' AND MOD(u.i, 3) <> 2)
       OR (cp.start_on = '2026-12-01' AND MOD(u.i, 5) = 0)
  ) x;

  -- Each payment owns a payment_operations row (V11); short codes come from the V15
  -- trigger, so insert in received order to keep PT/DG numbers chronological.
  INSERT INTO payment_operations (operation_id, owner_id) SELECT operation_id, recorded_by FROM seed_payments;
  INSERT INTO payments (receipt_code, charge_id, campaign_id, apartment_id, amount, received_at, recorded_by,
                        operation_id, request_fingerprint, payer_name, method, note,
                        content_snapshot, apartment_code_snapshot, collector_snapshot)
  SELECT CONCAT('BM-', s.operation_id), s.charge_id, s.campaign_id, s.apartment_id, s.amount, s.received_at,
         s.recorded_by, s.operation_id, SHA2(CONCAT('demo-seed:', s.operation_id), 256), s.payer_name, s.method,
         s.note, s.content_snapshot, s.apartment_code_snapshot, acc.display_name
  FROM seed_payments s JOIN accounts acc ON acc.id = s.recorded_by
  ORDER BY s.received_at, s.operation_id;

  -- One October receipt recorded against the wrong apartment and reversed.
  INSERT INTO payment_reversals (payment_id, reason, reversed_by, reversed_at)
  SELECT p.id, 'Thu nhầm căn, đã hoàn tiền cho người nộp.', v_admin, p.received_at + INTERVAL 2 DAY
  FROM payments p JOIN seed_units u ON u.apartment_id = p.apartment_id
  JOIN charges c ON c.id = p.charge_id AND c.fee_type_id = v_dv
  JOIN billing_periods bp ON bp.id = c.period_id AND bp.billing_month = '2026-10-01'
  WHERE u.i = 11 ORDER BY p.id LIMIT 1;

  -- ---------------------------------------------- demo password, marker
  -- Shared demo password for every account that can still be used; status is unchanged.
  UPDATE accounts SET password_hash = @bluemoon_demo_password_hash, auth_revision = auth_revision + 1
  WHERE status IN ('ACTIVE', 'LOCKED') AND deleted_at IS NULL AND password_hash <> @bluemoon_demo_password_hash;

  INSERT INTO audit_events (actor_id, recorded_at, action, resource_type, resource_id, metadata)
  VALUES (v_admin, CURRENT_TIMESTAMP(6), 'DEMO_SEED', 'SCHEMA', 0,
          JSON_OBJECT('seed', 'smart-v17', 'schema', DATABASE(), 'fictional', TRUE));

  COMMIT;
  DROP TEMPORARY TABLE IF EXISTS seed_units, seed_people, seed_plan, seed_payments;
END$$
DELIMITER ;

CALL bluemoon_seed_demo();
DROP PROCEDURE IF EXISTS bluemoon_seed_demo;
SET @bluemoon_demo_password_hash = NULL, @bluemoon_demo_confirm = NULL;

-- Summary for a quick visual check.
SELECT building_code, apartment_count, occupied_count, vacant_count, review_count,
       present_count, permanent_count, temporary_count, absent_count
FROM building_occupancy ORDER BY building_code;

SELECT DATE_FORMAT(billing_month, '%Y-%m') AS month, period_status, building_code, charged, paid, balance,
       paid_apartments, partial_apartments, unpaid_apartments
FROM building_period_debt ORDER BY billing_month, building_code;

SELECT login, role, status,
       (SELECT GROUP_CONCAT(building_code ORDER BY building_code) FROM cashier_assignment_overview o
        WHERE o.cashier_id = a.id AND o.is_active) AS active_buildings
FROM accounts a ORDER BY role, login;

SELECT status, COUNT(*) AS requests FROM cashier_registration_requests GROUP BY status;
SELECT title, status, target, payment_count, collected FROM campaign_contribution_summary ORDER BY start_on;
