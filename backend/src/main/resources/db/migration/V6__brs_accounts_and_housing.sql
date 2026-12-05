ALTER TABLE accounts
  DROP CHECK accounts_chk_2,
  ADD COLUMN deleted_at TIMESTAMP(6) NULL;

UPDATE accounts SET status = 'LOCKED' WHERE status = 'INACTIVE';

ALTER TABLE accounts
  ADD CONSTRAINT chk_accounts_status CHECK (status IN ('ACTIVE', 'LOCKED', 'DELETED'));

ALTER TABLE apartments
  ADD COLUMN tower VARCHAR(16) NULL,
  ADD COLUMN occupancy_status VARCHAR(16) NULL,
  ADD CONSTRAINT chk_apartments_occupancy CHECK (occupancy_status IN ('OCCUPIED', 'VACANT'));

UPDATE apartments SET tower = UPPER(SUBSTRING_INDEX(code, '-', 1))
WHERE REGEXP_LIKE(code, '^[[:alpha:]]{1,8}-[0-9]{3,4}$', 'i');

ALTER TABLE residents
  ADD COLUMN resident_code VARCHAR(40) NULL,
  ADD COLUMN phone VARCHAR(16) NULL,
  ADD COLUMN household_role VARCHAR(16) NULL,
  ADD COLUMN residency_type VARCHAR(16) NULL,
  ADD COLUMN verification_status VARCHAR(16) NULL,
  ADD COLUMN deleted_at TIMESTAMP(6) NULL,
  ADD CONSTRAINT chk_residents_role CHECK (household_role IN ('HEAD', 'MEMBER', 'TENANT')),
  ADD CONSTRAINT chk_residents_type CHECK (residency_type IN ('PERMANENT', 'TEMPORARY')),
  ADD CONSTRAINT chk_residents_verification CHECK (verification_status IN ('PENDING', 'VERIFIED'));

UPDATE residents r JOIN households h ON h.id = r.household_id
SET r.resident_code = CONCAT('NK-', r.id),
    r.household_role = CASE WHEN h.head_resident_id = r.id THEN 'HEAD' END,
    r.verification_status = 'PENDING';

ALTER TABLE residents
  MODIFY COLUMN resident_code VARCHAR(40) NOT NULL,
  MODIFY COLUMN verification_status VARCHAR(16) NOT NULL,
  ADD CONSTRAINT uq_residents_code UNIQUE (resident_code),
  ADD COLUMN current_head_household_id BIGINT GENERATED ALWAYS AS
    (CASE WHEN deleted_at IS NULL AND household_role = 'HEAD' THEN household_id END) STORED,
  ADD CONSTRAINT uq_residents_current_head UNIQUE (current_head_household_id),
  ADD INDEX idx_residents_current_household (household_id, deleted_at);

-- Migrate only states corroborated by the old active flag and present resident records.
-- Departures, active empty units and inactive occupied units stay pending manual review.
UPDATE apartments a
LEFT JOIN (
  SELECT h.apartment_id, COUNT(*) AS resident_count,
      SUM(r.current_status = 'DEPARTURE') AS departure_count
  FROM households h JOIN residents r ON r.household_id = h.id
  WHERE h.ended_on IS NULL AND h.started_on <= CURRENT_DATE()
  GROUP BY h.apartment_id
) current_households ON current_households.apartment_id = a.id
SET a.occupancy_status = CASE
  WHEN a.active = TRUE AND current_households.resident_count > 0 AND current_households.departure_count = 0
    THEN 'OCCUPIED'
  WHEN a.active = FALSE AND current_households.resident_count IS NULL THEN 'VACANT'
  ELSE NULL
END;
