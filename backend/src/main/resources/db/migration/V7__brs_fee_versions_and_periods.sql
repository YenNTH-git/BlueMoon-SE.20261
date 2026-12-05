ALTER TABLE fee_types
  ADD COLUMN description VARCHAR(500),
  ADD COLUMN unit VARCHAR(40),
  ADD COLUMN calculation_type VARCHAR(24) NOT NULL DEFAULT 'UNCONFIGURED',
  ADD CONSTRAINT chk_fee_calculation_type CHECK (calculation_type IN ('AREA', 'FLAT', 'UNCONFIGURED'));

ALTER TABLE fee_rates
  ADD COLUMN reason VARCHAR(500),
  DROP CHECK fee_rates_chk_2,
  ADD CONSTRAINT chk_fee_rate_nonnegative CHECK (unit_price >= 0);

ALTER TABLE billing_periods
  MODIFY COLUMN due_on DATE NULL,
  ADD COLUMN generation_warnings TEXT;

ALTER TABLE charges
  ADD COLUMN quantity_snapshot DECIMAL(10,2),
  DROP CHECK charges_chk_2,
  ADD CONSTRAINT chk_charge_rate_nonnegative CHECK (rate_snapshot >= 0),
  ADD CONSTRAINT chk_charge_quantity_positive CHECK (quantity_snapshot > 0);

-- V2–V5 charges were calculated using the stored area as quantity.
UPDATE charges SET quantity_snapshot = area_snapshot WHERE quantity_snapshot IS NULL;

ALTER TABLE charges
  MODIFY COLUMN quantity_snapshot DECIMAL(10,2) NOT NULL,
  ADD INDEX idx_charge_fee_period (fee_type_id, period_id);
