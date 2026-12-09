-- V15: short, human-readable voucher codes for payments.
--   PTyymm-nnnn  mandatory fee receipt (payments.charge_id IS NOT NULL)
--   DGyymm-nnnn  voluntary contribution (payments.campaign_id IS NOT NULL)
-- yymm is the Vietnam (UTC+7) month of received_at. nnnn is a per prefix/month counter,
-- zero-padded to 4 digits and widened naturally past 9999 (PT2612-10000), so codes
-- stay unique without any format change. receipt_code ("BM-<uuid>") and operation_id
-- are kept unchanged as the internal recovery / idempotency identifiers.

CREATE TABLE payment_code_counters (
  prefix CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  period CHAR(4) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  last_number INT UNSIGNED NOT NULL,
  PRIMARY KEY (prefix, period),
  CONSTRAINT chk_payment_code_prefix CHECK (prefix IN ('PT', 'DG')),
  CONSTRAINT chk_payment_code_period CHECK (REGEXP_LIKE(period, '^[0-9]{2}(0[1-9]|1[0-2])$')),
  CONSTRAINT chk_payment_code_number CHECK (last_number > 0)
);

ALTER TABLE payments
  ADD COLUMN short_code VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER receipt_code;

-- Backfill: number historical payments per prefix and Vietnam month in received order.
-- Epoch arithmetic keeps the month independent of the session time zone.
UPDATE payments p
JOIN (
  SELECT x.id, x.prefix, x.period,
         ROW_NUMBER() OVER (PARTITION BY x.prefix, x.period ORDER BY x.received_at, x.id) AS seq
  FROM (
    SELECT id, received_at,
           IF(charge_id IS NOT NULL, 'PT', 'DG') AS prefix,
           DATE_FORMAT(TIMESTAMPADD(SECOND, UNIX_TIMESTAMP(received_at) + 25200, '1970-01-01 00:00:00'), '%y%m') AS period
    FROM payments
  ) x
) numbered ON numbered.id = p.id
SET p.short_code = CONCAT(numbered.prefix, numbered.period, '-',
                          IF(numbered.seq < 10000, LPAD(numbered.seq, 4, '0'), numbered.seq));

INSERT INTO payment_code_counters (prefix, period, last_number)
SELECT SUBSTRING(short_code, 1, 2), SUBSTRING(short_code, 3, 4),
       MAX(CAST(SUBSTRING(short_code, 8) AS UNSIGNED))
FROM payments
GROUP BY SUBSTRING(short_code, 1, 2), SUBSTRING(short_code, 3, 4);

ALTER TABLE payments
  MODIFY COLUMN short_code VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ADD CONSTRAINT uq_payments_short_code UNIQUE (short_code),
  ADD CONSTRAINT chk_payments_short_code CHECK (
    REGEXP_LIKE(short_code, '^(PT|DG)[0-9]{2}(0[1-9]|1[0-2])-[0-9]{4,10}$', 'c')),
  ADD INDEX idx_payments_recorder_time (recorded_by, received_at);

DELIMITER $$

-- The counter row is locked by the inserting transaction until it commits, so
-- concurrent inserts in the same prefix/month are serialised and never share a number.
-- A rolled-back payment also rolls back its increment: no committed code is reissued.
CREATE TRIGGER trg_payments_short_code_bi BEFORE INSERT ON payments FOR EACH ROW
BEGIN
  DECLARE v_prefix CHAR(2);
  DECLARE v_period CHAR(4);
  DECLARE v_number INT UNSIGNED;
  IF NEW.short_code IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PAYMENT_SHORT_CODE_IS_GENERATED: leave short_code empty';
  END IF;
  IF NEW.received_at IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PAYMENT_RECEIVED_AT_REQUIRED';
  END IF;
  SET v_prefix = IF(NEW.charge_id IS NOT NULL, 'PT', 'DG');
  SET v_period = DATE_FORMAT(
    TIMESTAMPADD(SECOND, UNIX_TIMESTAMP(NEW.received_at) + 25200, '1970-01-01 00:00:00'), '%y%m');
  INSERT INTO payment_code_counters (prefix, period, last_number)
  VALUES (v_prefix, v_period, 1)
  ON DUPLICATE KEY UPDATE last_number = last_number + 1;
  SELECT last_number INTO v_number FROM payment_code_counters
  WHERE prefix = v_prefix AND period = v_period FOR UPDATE;
  SET NEW.short_code = CONCAT(v_prefix, v_period, '-', IF(v_number < 10000, LPAD(v_number, 4, '0'), v_number));
END$$

-- Financial and identity columns are immutable once recorded. Display-only fields
-- (payer_name, note, method and snapshots) remain editable for future corrections.
CREATE TRIGGER trg_payments_immutable_bu BEFORE UPDATE ON payments FOR EACH ROW
BEGIN
  IF NOT (NEW.short_code <=> OLD.short_code) OR NOT (NEW.receipt_code <=> OLD.receipt_code)
     OR NOT (NEW.operation_id <=> OLD.operation_id) OR NOT (NEW.amount <=> OLD.amount)
     OR NOT (NEW.charge_id <=> OLD.charge_id) OR NOT (NEW.campaign_id <=> OLD.campaign_id)
     OR NOT (NEW.contribution_household_id <=> OLD.contribution_household_id)
     OR NOT (NEW.apartment_id <=> OLD.apartment_id) OR NOT (NEW.received_at <=> OLD.received_at)
     OR NOT (NEW.recorded_by <=> OLD.recorded_by)
     OR NOT (NEW.request_fingerprint <=> OLD.request_fingerprint) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PAYMENT_IMMUTABLE: record a reversal instead of editing a payment';
  END IF;
END$$

CREATE TRIGGER trg_payments_no_delete BEFORE DELETE ON payments FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PAYMENT_HISTORY_READ_ONLY: payments are never deleted';
END$$

CREATE TRIGGER trg_payment_reversals_no_delete BEFORE DELETE ON payment_reversals FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PAYMENT_HISTORY_READ_ONLY: reversals are never deleted';
END$$

DELIMITER ;
