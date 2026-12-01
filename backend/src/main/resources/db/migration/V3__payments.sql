CREATE TABLE payments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  receipt_code VARCHAR(64) NOT NULL UNIQUE,
  charge_id BIGINT,
  campaign_id BIGINT,
  contribution_household_id BIGINT,
  amount DECIMAL(18,0) NOT NULL CHECK (amount > 0),
  received_at TIMESTAMP(6) NOT NULL,
  recorded_by BIGINT NOT NULL,
  operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  request_fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  CHECK ((charge_id IS NOT NULL AND campaign_id IS NULL AND contribution_household_id IS NULL)
    OR (charge_id IS NULL AND campaign_id IS NOT NULL AND contribution_household_id IS NOT NULL)),
  FOREIGN KEY (charge_id) REFERENCES charges(id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
  FOREIGN KEY (contribution_household_id) REFERENCES households(id),
  FOREIGN KEY (recorded_by) REFERENCES accounts(id),
  INDEX idx_payment_date_operator (received_at, recorded_by)
);

CREATE TABLE payment_reversals (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT NOT NULL UNIQUE,
  reason VARCHAR(500) NOT NULL,
  reversed_by BIGINT NOT NULL,
  reversed_at TIMESTAMP(6) NOT NULL,
  FOREIGN KEY (payment_id) REFERENCES payments(id),
  FOREIGN KEY (reversed_by) REFERENCES accounts(id),
  INDEX idx_reversal_timestamp (reversed_at)
);
