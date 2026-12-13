ALTER TABLE accounts DROP CHECK accounts_chk_1,
  ADD CONSTRAINT chk_accounts_role CHECK (role IN ('ADMIN','CASHIER','USER'));

CREATE TABLE resident_portal_accounts (
  account_id BIGINT PRIMARY KEY,
  apartment_id BIGINT NOT NULL UNIQUE,
  household_id BIGINT NOT NULL,
  head_resident_id BIGINT NOT NULL,
  FOREIGN KEY (account_id) REFERENCES accounts(id),
  FOREIGN KEY (apartment_id) REFERENCES apartments(id),
  FOREIGN KEY (household_id) REFERENCES households(id),
  FOREIGN KEY (head_resident_id, household_id) REFERENCES residents(id, household_id)
);

CREATE TABLE resident_member_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  account_id BIGINT NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(16) NOT NULL,
  household_role VARCHAR(24) NOT NULL CHECK (household_role IN ('MEMBER','TENANT')),
  residency_type VARCHAR(24) NOT NULL CHECK (residency_type IN ('PERMANENT','TEMPORARY')),
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  submitted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  reviewed_at TIMESTAMP(6),
  reviewed_by BIGINT,
  resident_id BIGINT UNIQUE,
  FOREIGN KEY (account_id) REFERENCES resident_portal_accounts(account_id),
  FOREIGN KEY (reviewed_by) REFERENCES accounts(id),
  FOREIGN KEY (resident_id) REFERENCES residents(id),
  INDEX idx_member_request_status (status,id),
  INDEX idx_member_request_account (account_id,id)
);

CREATE TABLE resident_feedback (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  account_id BIGINT NOT NULL,
  content VARCHAR(2000) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  submitted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  reviewed_at TIMESTAMP(6),
  reviewed_by BIGINT,
  FOREIGN KEY (account_id) REFERENCES resident_portal_accounts(account_id),
  FOREIGN KEY (reviewed_by) REFERENCES accounts(id),
  INDEX idx_feedback_status (status,id),
  INDEX idx_feedback_account (account_id,id)
);
