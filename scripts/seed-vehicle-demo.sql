-- Run after seed-demo.sql and Flyway V18, with a privileged MySQL account.
-- USE bluemoon_demo;
-- SET @bluemoon_vehicle_demo_confirm = 'bluemoon_demo';
-- SOURCE scripts/seed-vehicle-demo.sql;
SET NAMES utf8mb4;

DROP PROCEDURE IF EXISTS bluemoon_seed_vehicle_demo;
DELIMITER $$
CREATE PROCEDURE bluemoon_seed_vehicle_demo()
seed: BEGIN
  DECLARE v_admin BIGINT;
  DECLARE v_first BIGINT;
  DECLARE v_second BIGINT;
  DECLARE v_existing BIGINT;
  DECLARE v_period BIGINT;
  DECLARE v_month DATE;
  DECLARE v_today DATE DEFAULT DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR);
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF DATABASE() IS NULL OR DATABASE() NOT LIKE '%demo%'
      OR COALESCE(@bluemoon_vehicle_demo_confirm, '') <> DATABASE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Select and explicitly confirm the demo schema first.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '18' AND success = 1)
      OR NOT EXISTS (SELECT 1 FROM audit_events WHERE action = 'DEMO_SEED') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Run Flyway V18 and the initial BlueMoon demo seed first.';
  END IF;

  START TRANSACTION;
  -- Lock the two fee definitions before selecting a new month and adding fixtures.
  SELECT id INTO v_existing FROM fee_types WHERE code = 'PARKING-CAR' FOR UPDATE;
  SELECT id INTO v_existing FROM fee_types WHERE code = 'PARKING-MOTORBIKE' FOR UPDATE;
  SET v_existing = NULL;
  SELECT MAX(resource_id) INTO v_existing FROM audit_events WHERE action = 'DEMO_PARKING_SEED';
  IF v_existing IS NOT NULL THEN
    COMMIT;
    SELECT DATE_FORMAT(billing_month, '%Y-%m') AS demo_month, 'ALREADY_SEEDED' AS result
      FROM billing_periods WHERE id = v_existing;
    LEAVE seed;
  END IF;

  SELECT MIN(id) INTO v_admin FROM accounts
  WHERE role = 'ADMIN' AND status = 'ACTIVE' AND deleted_at IS NULL;
  IF v_admin IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'An active demo ADMIN account is required.';
  END IF;

  -- Use two occupied demo households with an effective head and no vehicles yet.
  SELECT h.id INTO v_first
  FROM apartments a JOIN households h ON h.apartment_id = a.id
  JOIN residents r ON r.id = h.head_resident_id
  JOIN resident_effective_status s ON s.resident_id = r.id
  WHERE a.occupancy_status = 'OCCUPIED' AND h.ended_on IS NULL AND h.started_on <= v_today
    AND r.resident_code LIKE 'NK-DEMO-%' AND r.deleted_at IS NULL AND s.effective_status <> 'DEPARTURE'
    AND NOT EXISTS (SELECT 1 FROM household_vehicles v WHERE v.household_id = h.id)
  ORDER BY a.code LIMIT 1 FOR UPDATE;

  SELECT h.id INTO v_second
  FROM apartments a JOIN households h ON h.apartment_id = a.id
  JOIN residents r ON r.id = h.head_resident_id
  JOIN resident_effective_status s ON s.resident_id = r.id
  WHERE a.occupancy_status = 'OCCUPIED' AND h.ended_on IS NULL AND h.started_on <= v_today
    AND r.resident_code LIKE 'NK-DEMO-%' AND r.deleted_at IS NULL AND s.effective_status <> 'DEPARTURE'
    AND h.id <> v_first
    AND NOT EXISTS (SELECT 1 FROM household_vehicles v WHERE v.household_id = h.id)
  ORDER BY a.code LIMIT 1 FOR UPDATE;
  IF v_first IS NULL OR v_second IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Two occupied demo households with a head and no vehicles are required.';
  END IF;

  SELECT GREATEST(DATE_SUB(v_today, INTERVAL (DAYOFMONTH(v_today) - 1) DAY),
    COALESCE(DATE_ADD(MAX(billing_month), INTERVAL 1 MONTH), DATE '2000-01-01'))
  INTO v_month FROM billing_periods;
  IF (SELECT COUNT(*) FROM fee_types f WHERE f.code IN ('PARKING-CAR', 'PARKING-MOTORBIKE')
      AND f.active AND EXISTS (SELECT 1 FROM fee_rates p WHERE p.fee_type_id = f.id AND p.effective_month <= v_month)) <> 2 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Both parking fees need an active price for the demo month.';
  END IF;

  INSERT INTO household_vehicles (household_id, registered_head_id, vehicle_type, plate, registered_by)
  SELECT h.id, h.head_resident_id, fixture.vehicle_type, fixture.plate, v_admin
  FROM households h
  JOIN (
    SELECT v_first AS household_id, 'CAR' AS vehicle_type, 'DEMOOTO001' AS plate
    UNION ALL SELECT v_first, 'CAR', 'DEMOOTO002'
    UNION ALL SELECT v_first, 'MOTORBIKE', 'DEMOXM001'
    UNION ALL SELECT v_first, 'MOTORBIKE', 'DEMOXM002'
    UNION ALL SELECT v_first, 'MOTORBIKE', 'DEMOXM003'
    UNION ALL SELECT v_second, 'MOTORBIKE', 'DEMOXM004'
  ) fixture ON fixture.household_id = h.id;

  INSERT INTO billing_periods (billing_month, status) VALUES (v_month, 'DRAFT');
  SET v_period = LAST_INSERT_ID();
  INSERT INTO charges (period_id, apartment_id, household_id, fee_type_id, fee_rate_id, area_snapshot,
                       quantity_snapshot, rate_snapshot, fee_name_snapshot, amount, head_name_snapshot,
                       household_label_snapshot, fee_unit_snapshot)
  SELECT v_period, a.id, h.id, f.id, p.id, a.area_m2, vehicles.quantity, p.unit_price,
    f.name, ROUND(vehicles.quantity * p.unit_price, 0), r.full_name, h.label, f.unit
  FROM (
    SELECT household_id, vehicle_type, COUNT(*) AS quantity FROM household_vehicles
    WHERE household_id IN (v_first, v_second) GROUP BY household_id, vehicle_type
  ) vehicles
  JOIN households h ON h.id = vehicles.household_id
  JOIN apartments a ON a.id = h.apartment_id
  JOIN residents r ON r.id = h.head_resident_id
  JOIN fee_types f ON f.code = CASE vehicles.vehicle_type WHEN 'CAR' THEN 'PARKING-CAR' ELSE 'PARKING-MOTORBIKE' END
  JOIN fee_rates p ON p.id = (
    SELECT price.id FROM fee_rates price WHERE price.fee_type_id = f.id AND price.effective_month <= v_month
    ORDER BY price.effective_month DESC LIMIT 1
  );

  INSERT INTO audit_events (actor_id, recorded_at, action, resource_type, resource_id)
  VALUES (v_admin, CURRENT_TIMESTAMP(6), 'DEMO_PARKING_SEED', 'BILLING_PERIOD', v_period);
  COMMIT;

  SELECT DATE_FORMAT(v_month, '%Y-%m') AS demo_month, a.code AS apartment_code,
    c.fee_name_snapshot AS fee_name, c.quantity_snapshot AS quantity, c.amount
  FROM charges c JOIN apartments a ON a.id = c.apartment_id
  WHERE c.period_id = v_period ORDER BY a.code, c.fee_type_id;
END$$
DELIMITER ;

CALL bluemoon_seed_vehicle_demo();
DROP PROCEDURE IF EXISTS bluemoon_seed_vehicle_demo;
SET @bluemoon_vehicle_demo_confirm = NULL;
