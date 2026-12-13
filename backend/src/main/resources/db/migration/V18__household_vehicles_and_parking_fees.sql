CREATE TABLE household_vehicles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  household_id BIGINT NOT NULL,
  registered_head_id BIGINT NOT NULL,
  vehicle_type VARCHAR(16) NOT NULL CHECK (vehicle_type IN ('CAR', 'MOTORBIKE')),
  plate VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  registered_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  registered_by BIGINT NOT NULL,
  CONSTRAINT uq_household_vehicles_plate UNIQUE (plate),
  CONSTRAINT chk_household_vehicles_plate CHECK (REGEXP_LIKE(plate, '^[A-Z0-9]{5,16}$', 'c')),
  FOREIGN KEY (household_id) REFERENCES households(id),
  FOREIGN KEY (registered_head_id, household_id) REFERENCES residents(id, household_id),
  FOREIGN KEY (registered_by) REFERENCES accounts(id),
  INDEX idx_vehicle_household_type (household_id, vehicle_type)
);

ALTER TABLE fee_types DROP CHECK chk_fee_calculation_type,
  ADD CONSTRAINT chk_fee_calculation_type CHECK (
    calculation_type IN ('AREA', 'FLAT', 'UNCONFIGURED', 'PARKING_CAR', 'PARKING_MOTORBIKE')
  );

-- The initial prices are set by the migration, with no interactive author.
ALTER TABLE fee_rates DROP FOREIGN KEY fee_rates_ibfk_2, MODIFY COLUMN created_by BIGINT NULL,
  ADD CONSTRAINT fk_fee_rates_author FOREIGN KEY (created_by) REFERENCES accounts(id);

INSERT INTO fee_types (code, name, nature, active, description, unit, calculation_type) VALUES
  ('PARKING-CAR', 'Phí gửi ô tô', 'MANDATORY', TRUE, 'Tính theo số ô tô đăng ký của hộ.', 'xe/tháng', 'PARKING_CAR'),
  ('PARKING-MOTORBIKE', 'Phí gửi xe máy', 'MANDATORY', TRUE, 'Tính theo số xe máy đăng ký của hộ.', 'xe/tháng', 'PARKING_MOTORBIKE');

INSERT INTO fee_rates (fee_type_id, effective_month, unit_price, reason)
SELECT id, CAST(DATE_FORMAT(UTC_TIMESTAMP() + INTERVAL 7 HOUR, '%Y-%m-01') AS DATE),
  CASE code WHEN 'PARKING-CAR' THEN 1200000 ELSE 70000 END,
  'Đơn giá ban đầu theo yêu cầu US25'
FROM fee_types WHERE code IN ('PARKING-CAR', 'PARKING-MOTORBIKE');
