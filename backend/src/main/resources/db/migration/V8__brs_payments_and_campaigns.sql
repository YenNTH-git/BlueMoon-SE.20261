-- Preserve OLD charge, campaign and household associations and receipt numbers.
-- The new receipt fields have no historical substitute and remain NULL on old rows.
ALTER TABLE payments
  DROP CHECK payments_chk_2,
  ADD COLUMN apartment_id BIGINT NULL,
  ADD COLUMN payer_name VARCHAR(150) NULL,
  ADD COLUMN method VARCHAR(16) NULL,
  ADD COLUMN note VARCHAR(500) NULL,
  ADD COLUMN content_snapshot VARCHAR(150) NULL,
  ADD COLUMN apartment_code_snapshot VARCHAR(32) NULL,
  ADD COLUMN collector_snapshot VARCHAR(150) NULL,
  ADD CONSTRAINT fk_payment_apartment FOREIGN KEY (apartment_id) REFERENCES apartments(id),
  ADD CONSTRAINT chk_payment_subject CHECK (
    (charge_id IS NOT NULL AND campaign_id IS NULL AND contribution_household_id IS NULL)
    OR (charge_id IS NULL AND campaign_id IS NOT NULL
        AND (contribution_household_id IS NOT NULL OR apartment_id IS NOT NULL))
  ),
  ADD CONSTRAINT chk_payment_method CHECK (method IS NULL OR method IN ('CASH', 'TRANSFER')),
  ADD INDEX idx_payment_campaign_apartment (campaign_id, apartment_id, received_at);

-- Old campaigns keep potentially unknown purpose, target, created and closing dates.
ALTER TABLE campaigns
  DROP FOREIGN KEY campaigns_ibfk_1,
  MODIFY COLUMN fee_type_id BIGINT NULL,
  ADD COLUMN purpose VARCHAR(500) NULL,
  ADD COLUMN target DECIMAL(18,0) NULL,
  ADD COLUMN created_at TIMESTAMP(6) NULL,
  ADD COLUMN closed_at TIMESTAMP(6) NULL,
  ADD CONSTRAINT fk_campaign_legacy_fee_type FOREIGN KEY (fee_type_id) REFERENCES fee_types(id),
  ADD CONSTRAINT chk_campaign_target CHECK (target IS NULL OR target > 0),
  ADD INDEX idx_campaign_status_expiry (status, end_on);
