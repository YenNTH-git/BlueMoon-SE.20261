-- Keep the applicant's BCrypt hash only while the request is pending.
-- On approval the API transfers it through the V13 trigger and clears this field.
ALTER TABLE cashier_registration_requests
  ADD COLUMN pending_password_hash VARCHAR(255) NULL,
  ADD CONSTRAINT chk_crr_pending_password CHECK (
    pending_password_hash IS NULL OR (
      status = 'PENDING' AND
      REGEXP_LIKE(pending_password_hash, '^[{]bcrypt[}][$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$', 'c')
    )
  );
