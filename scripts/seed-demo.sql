-- BlueMoon demo seed: fictional apartments, residents, fees, periods, payments and campaigns.
-- All names, phone numbers and amounts are made up for demos. Never run on real data.
--
-- Preconditions: Flyway reached V11 and the first ADMIN exists (bootstrap).
-- The procedure refuses to run if apartments, fees, periods or campaigns already exist,
-- and rolls back everything on any error.
--
-- Run as a MySQL user allowed to create routines (e.g. root), from the mysql client:
--   source D:/BlueMoon-SE.20261/scripts/seed-demo.sql
-- In batch mode (mysql < file) an error stops before the final DROP; the temporary
-- procedure is dropped again on the next run, or run DROP PROCEDURE bluemoon_seed_demo.
--
-- Seeded cashier accounts have an unusable password hash. Sign in as ADMIN and use
-- "Đặt lại mật khẩu" on each cashier before logging in with it.

SET NAMES utf8mb4;
USE bluemoon_db;
-- Literal timestamps below are Vietnam local time.
SET time_zone = '+07:00';

DROP PROCEDURE IF EXISTS bluemoon_seed_demo;

DELIMITER $$
CREATE PROCEDURE bluemoon_seed_demo()
BEGIN
  DECLARE v_admin BIGINT;
  DECLARE v_c1 BIGINT;
  DECLARE v_c2 BIGINT;
  DECLARE v_c1_name VARCHAR(150);
  DECLARE v_c2_name VARCHAR(150);
  DECLARE v_dv BIGINT;
  DECLARE v_ql BIGINT;
  DECLARE v_warning TEXT DEFAULT 'Căn cần rà soát hoặc không có hộ cư trú hiệu lực.';
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SELECT MIN(id) INTO v_admin FROM accounts
  WHERE role = 'ADMIN' AND status = 'ACTIVE' AND deleted_at IS NULL;
  IF v_admin IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: no active ADMIN. Start the backend once with BLUEMOON_BOOTSTRAP_ADMIN=true.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.tables
                 WHERE table_schema = DATABASE() AND table_name = 'payment_operations') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: schema is older than V11. Start the current backend once so Flyway migrates it.';
  END IF;
  IF EXISTS (SELECT 1 FROM apartments) OR EXISTS (SELECT 1 FROM fee_types)
      OR EXISTS (SELECT 1 FROM billing_periods) OR EXISTS (SELECT 1 FROM campaigns) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Seed aborted: database already has apartments, fees, periods or campaigns.';
  END IF;

  START TRANSACTION;

  -- Cashiers. '!' hash never matches, so the ADMIN must reset passwords first.
  INSERT INTO accounts (login, password_hash, display_name, contact, role, status, created_by)
  VALUES
    ('thuquy.lan',  '!seed-reset-required', 'Nguyễn Thị Lan',  '0901000001', 'CASHIER', 'ACTIVE', v_admin),
    ('thuquy.minh', '!seed-reset-required', 'Trần Văn Minh',   '0901000002', 'CASHIER', 'ACTIVE', v_admin),
    ('thuquy.cu',   '!seed-reset-required', 'Phạm Thu Hằng',   '0901000003', 'CASHIER', 'LOCKED', v_admin);
  SELECT id, display_name INTO v_c1, v_c1_name FROM accounts WHERE login = 'thuquy.lan';
  SELECT id, display_name INTO v_c2, v_c2_name FROM accounts WHERE login = 'thuquy.minh';

  -- 24 apartments: 19 occupied, 4 vacant, 1 pending review (NULL status).
  INSERT INTO apartments (code, tower, floor, area_m2, active, occupancy_status) VALUES
    ('A-1001','A',10, 82.50,TRUE,'OCCUPIED'), ('A-1002','A',10, 65.00,TRUE,'OCCUPIED'),
    ('A-1101','A',11, 82.50,TRUE,'OCCUPIED'), ('A-1102','A',11, 65.00,TRUE,'OCCUPIED'),
    ('A-1201','A',12, 90.00,TRUE,'OCCUPIED'), ('A-1202','A',12, 70.20,TRUE,'OCCUPIED'),
    ('A-1301','A',13, 90.00,TRUE,'OCCUPIED'), ('A-1302','A',13, 70.20,FALSE,'VACANT'),
    ('A-1401','A',14,105.00,TRUE,'OCCUPIED'), ('A-1402','A',14, 75.80,TRUE,'OCCUPIED'),
    ('A-1501','A',15,105.00,TRUE,'OCCUPIED'), ('A-1502','A',15, 75.80,TRUE,'OCCUPIED'),
    ('B-1001','B',10, 58.00,TRUE,'OCCUPIED'), ('B-1002','B',10, 58.00,TRUE,'OCCUPIED'),
    ('B-1101','B',11, 68.50,TRUE,'OCCUPIED'), ('B-1102','B',11, 68.50,FALSE,'VACANT'),
    ('B-1201','B',12, 72.00,TRUE,'OCCUPIED'), ('B-1202','B',12, 72.00,TRUE,'OCCUPIED'),
    ('B-1301','B',13, 80.00,TRUE,'OCCUPIED'), ('B-1302','B',13, 80.00,TRUE,'OCCUPIED'),
    ('B-1401','B',14, 95.00,TRUE,'OCCUPIED'), ('B-1402','B',14, 95.00,FALSE,'VACANT'),
    ('B-1501','B',15,120.00,TRUE,'OCCUPIED'), ('B-1502','B',15,120.00,TRUE,NULL);

  -- Households. B-1402 moved out on 2026-10-31; A-1502 moved in on 2026-11-15.
  INSERT INTO households (apartment_id, label, started_on, ended_on)
  SELECT a.id, v.label, v.started_on, v.ended_on
  FROM (VALUES
    ROW('A-1001','Hộ Nguyễn Văn An',   '2024-03-01', NULL),
    ROW('A-1002','Hộ Lê Hoàng Dũng',   '2024-05-10', NULL),
    ROW('A-1101','Hộ Hoàng Văn Giang', '2023-08-15', NULL),
    ROW('A-1102','Hộ Đỗ Quang Long',   '2025-01-05', NULL),
    ROW('A-1201','Hộ Đặng Văn Nam',    '2022-11-20', NULL),
    ROW('A-1202','Hộ Phan Thanh Phong','2024-09-01', NULL),
    ROW('A-1301','Hộ Võ Minh Quân',    '2023-02-14', NULL),
    ROW('A-1401','Hộ Dương Văn Tài',   '2021-06-01', NULL),
    ROW('A-1402','Hộ Tạ Minh Tuấn',    '2025-04-12', NULL),
    ROW('A-1501','Hộ Kiều Văn Việt',   '2022-03-03', NULL),
    ROW('A-1502','Hộ Cao Đình Bảo',    '2026-11-15', NULL),
    ROW('B-1001','Hộ Lương Văn Đạt',   '2025-07-01', NULL),
    ROW('B-1002','Hộ Quách Văn Hiếu',  '2024-01-20', NULL),
    ROW('B-1101','Hộ Mạc Văn Khoa',    '2023-10-10', NULL),
    ROW('B-1201','Hộ Hà Văn Lộc',      '2024-12-01', NULL),
    ROW('B-1202','Hộ Triệu Văn Nghĩa', '2022-08-08', NULL),
    ROW('B-1301','Hộ Doãn Văn Phương', '2025-02-28', NULL),
    ROW('B-1302','Hộ Bạch Văn Quang',  '2023-05-05', NULL),
    ROW('B-1401','Hộ Ninh Văn Thắng',  '2021-12-12', NULL),
    ROW('B-1402','Hộ Giáp Văn Hùng',   '2023-04-01', '2026-10-31'),
    ROW('B-1501','Hộ Văn Đức Toàn',    '2022-01-15', NULL)
  ) AS v(code, label, started_on, ended_on)
  JOIN apartments a ON a.code = v.code;

  -- Residents (all fictional). Each apartment has exactly one household above.
  INSERT INTO residents (household_id, full_name, current_status, resident_code, phone,
                         household_role, residency_type, verification_status)
  SELECT h.id, v.full_name, v.current_status, v.resident_code, v.phone, v.household_role,
         v.residency_type, v.verification_status
  FROM (VALUES
    ROW('A-1001','Nguyễn Văn An',     'RECORDED', 'NK-DEMO-0001','0912345601','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1001','Trần Thị Bình',     'RECORDED', 'NK-DEMO-0002','0912345602','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1001','Nguyễn Minh Châu',  'RECORDED', 'NK-DEMO-0003',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1002','Lê Hoàng Dũng',     'RECORDED', 'NK-DEMO-0004','0912345604','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1002','Phạm Thị Hà',       'RECORDED', 'NK-DEMO-0005','0912345605','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1101','Hoàng Văn Giang',   'RECORDED', 'NK-DEMO-0006','0912345606','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1101','Vũ Thị Hạnh',       'RECORDED', 'NK-DEMO-0007','0912345607','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1101','Hoàng Gia Huy',     'RECORDED', 'NK-DEMO-0008','0912345608','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1101','Hoàng Ngọc Khánh',  'RECORDED', 'NK-DEMO-0009',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1102','Đỗ Quang Long',     'RECORDED', 'NK-DEMO-0010','0912345610','HEAD',  'TEMPORARY','VERIFIED'),
    ROW('A-1102','Bùi Thu Mai',       'RECORDED', 'NK-DEMO-0011','0912345611','TENANT','TEMPORARY','PENDING'),
    ROW('A-1201','Đặng Văn Nam',      'RECORDED', 'NK-DEMO-0012','0912345612','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1201','Ngô Thị Oanh',      'RECORDED', 'NK-DEMO-0013','0912345613','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1201','Đặng Phương Linh',  'RECORDED', 'NK-DEMO-0014',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1202','Phan Thanh Phong',  'RECORDED', 'NK-DEMO-0015','0912345615','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1202','Trịnh Thị Quỳnh',   'RECORDED', 'NK-DEMO-0016','0912345616','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1301','Võ Minh Quân',      'RECORDED', 'NK-DEMO-0017','0912345617','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1301','Lý Thị Hồng',       'RECORDED', 'NK-DEMO-0018','0912345618','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1301','Võ Bảo Ngọc',       'RECORDED', 'NK-DEMO-0019',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1301','Lý Văn Sơn',        'RECORDED', 'NK-DEMO-0020','0912345620','MEMBER','TEMPORARY','PENDING'),
    ROW('A-1401','Dương Văn Tài',     'RECORDED', 'NK-DEMO-0021','0912345621','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1401','Mai Thị Thảo',      'RECORDED', 'NK-DEMO-0022','0912345622','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1401','Dương Đức Trung',   'RECORDED', 'NK-DEMO-0023','0912345623','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1401','Dương Thị Uyên',    'RECORDED', 'NK-DEMO-0024',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1402','Tạ Minh Tuấn',      'ARRIVAL',  'NK-DEMO-0025','0912345625','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1402','Hồ Thị Vân',        'ARRIVAL',  'NK-DEMO-0026','0912345626','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1501','Kiều Văn Việt',     'RECORDED', 'NK-DEMO-0027','0912345627','HEAD',  'PERMANENT','VERIFIED'),
    ROW('A-1501','Lâm Thị Xuân',      'RECORDED', 'NK-DEMO-0028','0912345628','MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1501','Kiều Anh Yến',      'RECORDED', 'NK-DEMO-0029',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('A-1502','Cao Đình Bảo',      'ARRIVAL',  'NK-DEMO-0030','0912345630','HEAD',  'PERMANENT','PENDING'),
    ROW('A-1502','Châu Thị Diệp',     'ARRIVAL',  'NK-DEMO-0031','0912345631','MEMBER','PERMANENT','PENDING'),
    ROW('B-1001','Lương Văn Đạt',     'RECORDED', 'NK-DEMO-0032','0912345632','HEAD',  'TEMPORARY','VERIFIED'),
    ROW('B-1001','Tô Thị Duyên',      'RECORDED', 'NK-DEMO-0033','0912345633','TENANT','TEMPORARY','VERIFIED'),
    ROW('B-1002','Quách Văn Hiếu',    'RECORDED', 'NK-DEMO-0034','0912345634','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1002','Âu Thị Hương',      'RECORDED', 'NK-DEMO-0035','0912345635','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1101','Mạc Văn Khoa',      'RECORDED', 'NK-DEMO-0036','0912345636','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1101','Thái Thị Lan',      'RECORDED', 'NK-DEMO-0037','0912345637','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1101','Mạc Gia Lâm',       'RECORDED', 'NK-DEMO-0038',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1201','Hà Văn Lộc',        'RECORDED', 'NK-DEMO-0039','0912345639','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1201','Đinh Thị Mến',      'RECORDED', 'NK-DEMO-0040','0912345640','MEMBER','PERMANENT','PENDING'),
    ROW('B-1202','Triệu Văn Nghĩa',   'RECORDED', 'NK-DEMO-0041','0912345641','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1202','Kim Thị Nhung',     'RECORDED', 'NK-DEMO-0042','0912345642','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1202','Triệu Minh Phúc',   'RECORDED', 'NK-DEMO-0043',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1301','Doãn Văn Phương',   'RECORDED', 'NK-DEMO-0044','0912345644','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1302','Bạch Văn Quang',    'RECORDED', 'NK-DEMO-0045','0912345645','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1302','La Thị Sen',        'RECORDED', 'NK-DEMO-0046','0912345646','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1302','Bạch Thanh Tâm',    'RECORDED', 'NK-DEMO-0047',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1401','Ninh Văn Thắng',    'RECORDED', 'NK-DEMO-0048','0912345648','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1401','Khúc Thị Thoa',     'RECORDED', 'NK-DEMO-0049','0912345649','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1401','Ninh Hải Thịnh',    'RECORDED', 'NK-DEMO-0050',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1401','Ninh Thu Trang',    'RECORDED', 'NK-DEMO-0051',NULL,        'MEMBER','PERMANENT','VERIFIED'),
    -- Former household: head role removed when they moved out (as the app does).
    ROW('B-1402','Giáp Văn Hùng',     'DEPARTURE','NK-DEMO-0052','0912345652','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1402','Lã Thị Liên',       'DEPARTURE','NK-DEMO-0053','0912345653','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1501','Văn Đức Toàn',      'RECORDED', 'NK-DEMO-0054','0912345654','HEAD',  'PERMANENT','VERIFIED'),
    ROW('B-1501','Tăng Thị Uyên',     'RECORDED', 'NK-DEMO-0055','0912345655','MEMBER','PERMANENT','VERIFIED'),
    ROW('B-1501','Văn Bảo Vy',        'RECORDED', 'NK-DEMO-0056',NULL,        'MEMBER','PERMANENT','VERIFIED')
  ) AS v(code, full_name, current_status, resident_code, phone, household_role, residency_type, verification_status)
  JOIN apartments a ON a.code = v.code
  JOIN households h ON h.apartment_id = a.id;

  UPDATE households h
  JOIN residents r ON r.household_id = h.id AND r.household_role = 'HEAD' AND r.deleted_at IS NULL
  SET h.head_resident_id = r.id;

  -- Residency events: active temporary absence/stay, expired absence, arrivals, departures.
  INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
  SELECT r.id, v.event_type, v.start_on, v.end_on, v.recorded_at, v_admin
  FROM (VALUES
    ROW('NK-DEMO-0008','TEMP_ABSENCE','2026-09-01','2027-06-30','2026-08-28 09:15:00'),
    ROW('NK-DEMO-0020','TEMP_STAY',   '2026-11-25','2027-02-25','2026-11-25 10:30:00'),
    ROW('NK-DEMO-0033','TEMP_ABSENCE','2026-06-01','2026-06-30','2026-05-30 14:00:00'),
    ROW('NK-DEMO-0025','ARRIVAL',     '2025-04-12',NULL,        '2025-04-12 08:45:00'),
    ROW('NK-DEMO-0026','ARRIVAL',     '2025-04-12',NULL,        '2025-04-12 08:47:00'),
    ROW('NK-DEMO-0030','ARRIVAL',     '2026-11-15',NULL,        '2026-11-15 09:00:00'),
    ROW('NK-DEMO-0031','ARRIVAL',     '2026-11-15',NULL,        '2026-11-15 09:02:00'),
    ROW('NK-DEMO-0052','DEPARTURE',   '2026-10-31',NULL,        '2026-10-31 16:20:00'),
    ROW('NK-DEMO-0053','DEPARTURE',   '2026-10-31',NULL,        '2026-10-31 16:22:00')
  ) AS v(resident_code, event_type, start_on, end_on, recorded_at)
  JOIN residents r ON r.resident_code = v.resident_code;

  -- Mandatory fees: area-based service fee (price raised from 2026-11) and flat management fee.
  INSERT INTO fee_types (code, name, nature, active, description, unit, calculation_type) VALUES
    ('DEMO-DICHVU','Phí dịch vụ chung cư','MANDATORY',TRUE,
     'Vệ sinh khu vực chung, an ninh, vận hành thang máy','đồng/m²/tháng','AREA'),
    ('DEMO-QUANLY','Phí quản lý vận hành','MANDATORY',TRUE,
     'Chi phí ban quản lý và bảo trì định kỳ','đồng/căn/tháng','FLAT');
  SELECT id INTO v_dv FROM fee_types WHERE code = 'DEMO-DICHVU';
  SELECT id INTO v_ql FROM fee_types WHERE code = 'DEMO-QUANLY';

  INSERT INTO fee_rates (fee_type_id, effective_month, unit_price, reason, created_by) VALUES
    (v_dv, '2026-01-01',   7000, 'Giá ban đầu', v_admin),
    (v_dv, '2026-11-01',   7500, 'Điều chỉnh theo nghị quyết hội nghị nhà chung cư tháng 10/2026', v_admin),
    (v_ql, '2026-01-01', 150000, 'Giá ban đầu', v_admin);

  -- Periods: October and November closed, December collecting.
  INSERT INTO billing_periods (billing_month, status, due_on, revision, finalized_at, finalized_by, generation_warnings) VALUES
    ('2026-10-01','FINALIZED',NULL,1,'2026-11-03 17:00:00',v_admin,v_warning),
    ('2026-11-01','FINALIZED',NULL,1,'2026-12-02 17:00:00',v_admin,v_warning),
    ('2026-12-01','DRAFT',    NULL,0,NULL,NULL,v_warning);

  -- Charges for households living there on the first day of each period,
  -- priced with the latest rate effective in that month (HALF_UP to whole VND).
  INSERT INTO charges (period_id, apartment_id, household_id, fee_type_id, fee_rate_id, area_snapshot,
                       quantity_snapshot, rate_snapshot, fee_name_snapshot, amount, head_name_snapshot,
                       household_label_snapshot, fee_unit_snapshot)
  SELECT p.id, a.id, h.id, f.id, fr.id, a.area_m2, q.quantity, fr.unit_price, f.name,
         ROUND(q.quantity * fr.unit_price, 0),
         COALESCE(head.full_name,
                  (SELECT r.full_name FROM residents r WHERE r.household_id = h.id ORDER BY r.id LIMIT 1)),
         h.label, f.unit
  FROM billing_periods p
  JOIN households h ON h.started_on <= p.billing_month
                   AND (h.ended_on IS NULL OR h.ended_on >= p.billing_month)
  JOIN apartments a ON a.id = h.apartment_id
  JOIN fee_types f ON f.nature = 'MANDATORY'
  JOIN fee_rates fr ON fr.fee_type_id = f.id AND fr.effective_month =
       (SELECT MAX(x.effective_month) FROM fee_rates x
        WHERE x.fee_type_id = f.id AND x.effective_month <= p.billing_month)
  JOIN LATERAL (SELECT CASE WHEN f.calculation_type = 'FLAT' THEN 1.00 ELSE a.area_m2 END AS quantity) q
  LEFT JOIN residents head ON head.id = h.head_resident_id;

  -- Generation issues as the app records them: vacant units and the unit pending review.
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

  -- Payments are staged first so each one gets a matching payment_operations row (V11).
  DROP TEMPORARY TABLE IF EXISTS seed_payments;
  CREATE TEMPORARY TABLE seed_payments (
    operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    charge_id BIGINT NULL,
    campaign_id BIGINT NULL,
    amount DECIMAL(18,0) NOT NULL,
    received_at TIMESTAMP(6) NOT NULL,
    recorded_by BIGINT NOT NULL,
    apartment_id BIGINT NOT NULL,
    payer_name VARCHAR(150) NOT NULL,
    method VARCHAR(16) NOT NULL,
    note VARCHAR(500) NULL,
    content_snapshot VARCHAR(150) NOT NULL,
    apartment_code_snapshot VARCHAR(32) NOT NULL,
    collector_snapshot VARCHAR(150) NOT NULL
  );

  -- Mandatory payments.
  --  Oct: paid in full except apartments with id % 6 = 0 and the household that moved out.
  --  Nov: id % 3 = 0 paid in full, id % 3 = 1 paid half of the service fee, others unpaid.
  --  Dec: id % 4 = 0 paid in full so far.
  INSERT INTO seed_payments (operation_id, charge_id, amount, received_at, recorded_by, apartment_id,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot, collector_snapshot)
  SELECT UUID(),
         c.id,
         CASE WHEN MONTH(p.billing_month) = 11 AND MOD(a.id, 3) = 1 AND c.fee_type_id = v_dv
              THEN ROUND(c.amount / 2, -3) ELSE c.amount END,
         CASE MONTH(p.billing_month)
           WHEN 12 THEN p.billing_month + INTERVAL MOD(a.id, 6) DAY + INTERVAL (8 + MOD(a.id, 9)) HOUR
           ELSE p.billing_month + INTERVAL (3 + MOD(a.id * 7, 20)) DAY + INTERVAL (8 + MOD(a.id, 9)) HOUR
         END,
         IF(MOD(a.id, 2) = 0, v_c1, v_c2),
         a.id,
         c.head_name_snapshot,
         IF(MOD(a.id, 2) = 0, 'TRANSFER', 'CASH'),
         IF(MOD(a.id, 2) = 0, 'Chuyển khoản ngân hàng', NULL),
         c.fee_name_snapshot,
         a.code,
         IF(MOD(a.id, 2) = 0, v_c1_name, v_c2_name)
  FROM charges c
  JOIN billing_periods p ON p.id = c.period_id
  JOIN apartments a ON a.id = c.apartment_id
  WHERE (MONTH(p.billing_month) = 10 AND MOD(a.id, 6) <> 0 AND a.occupancy_status = 'OCCUPIED')
     OR (MONTH(p.billing_month) = 11 AND MOD(a.id, 3) IN (0, 1))
     OR (MONTH(p.billing_month) = 12 AND MOD(a.id, 4) = 0);

  -- Campaigns: one closed, two open (one with no contributions yet).
  INSERT INTO campaigns (fee_type_id, title, purpose, target, start_on, end_on, status, created_at, closed_at) VALUES
    (NULL,'Quỹ khuyến học năm học 2026–2027','Trao học bổng cho con em cư dân có thành tích tốt',
     15000000,'2026-08-01','2026-09-30','CLOSED','2026-07-28 09:00:00','2026-10-01 00:05:00'),
    (NULL,'Ủng hộ đồng bào vùng lũ miền Trung','Hỗ trợ nhu yếu phẩm cho các hộ bị ảnh hưởng bởi lũ',
     30000000,'2026-11-10','2026-12-31','OPEN','2026-11-09 15:00:00',NULL),
    (NULL,'Trang trí Tết Đinh Mùi 2027','Mua hoa, đèn và trang trí sảnh các tòa dịp Tết',
     10000000,'2026-12-01','2027-01-20','OPEN','2026-11-30 10:00:00',NULL);

  INSERT INTO seed_payments (operation_id, campaign_id, apartment_id, amount, received_at, recorded_by,
                             payer_name, method, note, content_snapshot, apartment_code_snapshot, collector_snapshot)
  SELECT UUID(),
         cp.id, a.id,
         CASE cp.title
           WHEN 'Quỹ khuyến học năm học 2026–2027' THEN 200000 + MOD(a.id, 3) * 100000
           WHEN 'Ủng hộ đồng bào vùng lũ miền Trung' THEN ELT(1 + MOD(a.id, 3), 500000, 300000, 1000000)
           ELSE 200000
         END,
         CASE cp.title
           WHEN 'Quỹ khuyến học năm học 2026–2027'
             THEN TIMESTAMP('2026-08-03') + INTERVAL MOD(a.id * 5, 55) DAY + INTERVAL (9 + MOD(a.id, 8)) HOUR
           WHEN 'Ủng hộ đồng bào vùng lũ miền Trung'
             THEN TIMESTAMP('2026-11-11') + INTERVAL MOD(a.id * 5, 25) DAY + INTERVAL (9 + MOD(a.id, 8)) HOUR
           ELSE TIMESTAMP('2026-12-01') + INTERVAL MOD(a.id, 6) DAY + INTERVAL (9 + MOD(a.id, 8)) HOUR
         END,
         IF(MOD(a.id, 2) = 0, v_c2, v_c1),
         head.full_name,
         IF(MOD(a.id, 3) = 0, 'TRANSFER', 'CASH'),
         NULL,
         cp.title,
         a.code,
         IF(MOD(a.id, 2) = 0, v_c2_name, v_c1_name)
  FROM campaigns cp
  JOIN households h ON h.started_on <= cp.start_on AND (h.ended_on IS NULL OR h.ended_on >= cp.end_on)
  JOIN apartments a ON a.id = h.apartment_id
  JOIN residents head ON head.id = h.head_resident_id
  WHERE (cp.title = 'Quỹ khuyến học năm học 2026–2027' AND MOD(a.id, 2) = 1)
     OR (cp.title = 'Ủng hộ đồng bào vùng lũ miền Trung' AND MOD(a.id, 3) <> 2)
     OR (cp.title = 'Trang trí Tết Đinh Mùi 2027' AND MOD(a.id, 5) = 0);

  -- Same receipt format as the app: BM-<operation id>.
  INSERT INTO payment_operations (operation_id, owner_id)
  SELECT operation_id, recorded_by FROM seed_payments;

  INSERT INTO payments (receipt_code, charge_id, campaign_id, apartment_id, amount, received_at, recorded_by,
                        operation_id, request_fingerprint, payer_name, method, note,
                        content_snapshot, apartment_code_snapshot, collector_snapshot)
  SELECT CONCAT('BM-', operation_id), charge_id, campaign_id, apartment_id, amount, received_at, recorded_by,
         operation_id, SHA2(CONCAT('demo-seed:', operation_id), 256), payer_name, method, note,
         content_snapshot, apartment_code_snapshot, collector_snapshot
  FROM seed_payments
  ORDER BY received_at, operation_id;

  DROP TEMPORARY TABLE seed_payments;
  COMMIT;
END$$
DELIMITER ;

CALL bluemoon_seed_demo();
DROP PROCEDURE IF EXISTS bluemoon_seed_demo;

-- Summary for a quick visual check.
SELECT
  (SELECT COUNT(*) FROM apartments) AS apartments,
  (SELECT COUNT(*) FROM households) AS households,
  (SELECT COUNT(*) FROM residents) AS residents,
  (SELECT COUNT(*) FROM accounts WHERE role = 'CASHIER') AS cashiers,
  (SELECT COUNT(*) FROM charges) AS charges,
  (SELECT COUNT(*) FROM payments) AS payments,
  (SELECT COUNT(*) FROM campaigns) AS campaigns;

SELECT DATE_FORMAT(p.billing_month, '%Y-%m') AS month, p.status,
       COUNT(*) AS charges, SUM(c.amount) AS total_due,
       SUM((SELECT COALESCE(SUM(x.amount), 0) FROM payments x WHERE x.charge_id = c.id)) AS total_paid
FROM billing_periods p JOIN charges c ON c.period_id = p.id
GROUP BY p.id ORDER BY p.billing_month;

SELECT cp.title, cp.status, cp.target, COUNT(x.id) AS contributions, COALESCE(SUM(x.amount), 0) AS raised
FROM campaigns cp LEFT JOIN payments x ON x.campaign_id = cp.id
GROUP BY cp.id ORDER BY cp.start_on;
