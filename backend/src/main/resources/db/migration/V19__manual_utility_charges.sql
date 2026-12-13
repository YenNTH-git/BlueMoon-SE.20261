ALTER TABLE fee_types DROP CHECK chk_fee_calculation_type,
  ADD CONSTRAINT chk_fee_calculation_type CHECK (
    calculation_type IN ('AREA', 'FLAT', 'UNCONFIGURED', 'PARKING_CAR', 'PARKING_MOTORBIKE', 'UTILITY_MANUAL')
  );

ALTER TABLE charges MODIFY COLUMN fee_rate_id BIGINT NULL;

INSERT INTO fee_types (code, name, nature, active, description, unit, calculation_type) VALUES
  ('UTILITY-ELECTRICITY', 'Tiền điện', 'MANDATORY', TRUE, 'Thu hộ theo thông báo của nhà cung cấp.', 'hóa đơn', 'UTILITY_MANUAL'),
  ('UTILITY-WATER', 'Tiền nước', 'MANDATORY', TRUE, 'Thu hộ theo thông báo của nhà cung cấp.', 'hóa đơn', 'UTILITY_MANUAL'),
  ('UTILITY-INTERNET', 'Tiền internet', 'MANDATORY', TRUE, 'Thu hộ theo thông báo của nhà cung cấp.', 'hóa đơn', 'UTILITY_MANUAL');
