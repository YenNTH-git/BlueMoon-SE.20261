-- V13: cashier building assignments and cashier registration requests.
-- Approving a request (PENDING -> APPROVED) provisions the CASHIER account, its first
-- building assignment and the audit trail inside the same statement via a BEFORE UPDATE
-- trigger. MySQL forbids a trigger from updating its own table, so the trigger writes to
-- accounts / cashier_building_assignments / audit_events and fills NEW.* columns instead.
-- Business dates use the Vietnam calendar day, matching V9.

CREATE TABLE cashier_registration_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  requested_login VARCHAR(120) NOT NULL,
  phone VARCHAR(16) NULL,
  email VARCHAR(180) NULL,
  requested_building_id BIGINT NOT NULL,
  note VARCHAR(500) NULL,
  submitted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  reviewed_by BIGINT NULL,
  reviewed_at TIMESTAMP(6) NULL,
  rejection_reason VARCHAR(500) NULL,
  -- Write-only hand-off: the backend sets PasswordEncoder.encode(...) output ("{bcrypt}$2a$...")
  -- together with status='APPROVED';
  -- the trigger copies it into accounts and clears it, so it is never persisted here.
  approved_password_hash VARCHAR(255) NULL,
  account_id BIGINT NULL,
  pending_login VARCHAR(120) GENERATED ALWAYS AS
    (CASE WHEN status = 'PENDING' THEN requested_login END) STORED,
  CONSTRAINT chk_crr_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  CONSTRAINT chk_crr_login CHECK (REGEXP_LIKE(requested_login, '^[A-Za-z0-9._-]{3,120}$', 'c')),
  CONSTRAINT chk_crr_full_name CHECK (CHAR_LENGTH(TRIM(full_name)) > 0),
  CONSTRAINT chk_crr_contact CHECK (phone IS NOT NULL OR email IS NOT NULL),
  CONSTRAINT chk_crr_review CHECK (
    (status = 'PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND account_id IS NULL
       AND rejection_reason IS NULL AND approved_password_hash IS NULL)
    OR (status = 'APPROVED' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
       AND account_id IS NOT NULL AND rejection_reason IS NULL AND approved_password_hash IS NULL)
    OR (status = 'REJECTED' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
       AND account_id IS NULL AND rejection_reason IS NOT NULL AND approved_password_hash IS NULL)),
  CONSTRAINT fk_crr_building FOREIGN KEY (requested_building_id) REFERENCES buildings(id),
  CONSTRAINT fk_crr_reviewer FOREIGN KEY (reviewed_by) REFERENCES accounts(id),
  CONSTRAINT fk_crr_account FOREIGN KEY (account_id) REFERENCES accounts(id),
  CONSTRAINT uq_crr_account UNIQUE (account_id),
  CONSTRAINT uq_crr_pending_login UNIQUE (pending_login),
  INDEX idx_crr_status_submitted (status, submitted_at),
  INDEX idx_crr_login (requested_login)
);

CREATE TABLE cashier_building_assignments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  cashier_id BIGINT NOT NULL,
  building_id BIGINT NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NULL,
  assigned_by BIGINT NOT NULL,
  assigned_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ended_by BIGINT NULL,
  ended_at TIMESTAMP(6) NULL,
  note VARCHAR(500) NULL,
  registration_request_id BIGINT NULL,
  open_marker TINYINT GENERATED ALWAYS AS (CASE WHEN ends_on IS NULL THEN 1 END) STORED,
  CONSTRAINT chk_cba_period CHECK (ends_on IS NULL OR ends_on >= starts_on),
  CONSTRAINT chk_cba_end_audit CHECK (
    (ends_on IS NULL AND ended_by IS NULL AND ended_at IS NULL)
    OR (ends_on IS NOT NULL AND ended_by IS NOT NULL AND ended_at IS NOT NULL)),
  CONSTRAINT fk_cba_cashier FOREIGN KEY (cashier_id) REFERENCES accounts(id),
  CONSTRAINT fk_cba_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  CONSTRAINT fk_cba_assigned_by FOREIGN KEY (assigned_by) REFERENCES accounts(id),
  CONSTRAINT fk_cba_ended_by FOREIGN KEY (ended_by) REFERENCES accounts(id),
  CONSTRAINT fk_cba_request FOREIGN KEY (registration_request_id) REFERENCES cashier_registration_requests(id),
  -- At most one open-ended assignment per cashier and building.
  CONSTRAINT uq_cba_open UNIQUE (cashier_id, building_id, open_marker),
  INDEX idx_cba_cashier_scope (cashier_id, ends_on, starts_on, building_id),
  INDEX idx_cba_building_scope (building_id, ends_on, starts_on, cashier_id)
);

DELIMITER $$

-- Assignments: only ADMIN assigns, only CASHIER accounts are assigned, periods never
-- overlap for the same cashier and building, and history rows are append-only except
-- for closing an open assignment once.
CREATE TRIGGER trg_cba_bi BEFORE INSERT ON cashier_building_assignments FOR EACH ROW
BEGIN
  DECLARE v_role VARCHAR(24) DEFAULT NULL;
  DECLARE v_status VARCHAR(24) DEFAULT NULL;
  DECLARE v_active BOOLEAN DEFAULT NULL;
  -- Serialise assignment changes per cashier so the overlap check is race-free.
  SELECT role, status INTO v_role, v_status FROM accounts WHERE id = NEW.cashier_id FOR UPDATE;
  IF v_role IS NULL OR v_role <> 'CASHIER' OR v_status = 'DELETED' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_CASHIER_INVALID: assignee must be a non-deleted CASHIER';
  END IF;
  SET v_role = NULL, v_status = NULL;
  SELECT role, status INTO v_role, v_status FROM accounts WHERE id = NEW.assigned_by FOR SHARE;
  IF v_role IS NULL OR v_role <> 'ADMIN' OR v_status <> 'ACTIVE' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_ADMIN_REQUIRED: only an active ADMIN can assign buildings';
  END IF;
  SELECT active INTO v_active FROM buildings WHERE id = NEW.building_id FOR SHARE;
  IF v_active IS NULL OR v_active = FALSE THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_BUILDING_INACTIVE';
  END IF;
  IF EXISTS (SELECT 1 FROM cashier_building_assignments o
             WHERE o.cashier_id = NEW.cashier_id AND o.building_id = NEW.building_id
               AND o.starts_on <= COALESCE(NEW.ends_on, DATE '9999-12-31')
               AND COALESCE(o.ends_on, DATE '9999-12-31') >= NEW.starts_on) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_OVERLAP: cashier already assigned to this building in that period';
  END IF;
END$$

CREATE TRIGGER trg_cba_bu BEFORE UPDATE ON cashier_building_assignments FOR EACH ROW
BEGIN
  DECLARE v_role VARCHAR(24) DEFAULT NULL;
  DECLARE v_status VARCHAR(24) DEFAULT NULL;
  IF NEW.cashier_id <> OLD.cashier_id OR NEW.building_id <> OLD.building_id
     OR NEW.starts_on <> OLD.starts_on OR NEW.assigned_by <> OLD.assigned_by
     OR NEW.assigned_at <> OLD.assigned_at
     OR NOT (NEW.registration_request_id <=> OLD.registration_request_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_HISTORY_READ_ONLY: create a new assignment instead';
  END IF;
  IF OLD.ends_on IS NOT NULL AND (NOT (NEW.ends_on <=> OLD.ends_on)
     OR NOT (NEW.ended_by <=> OLD.ended_by) OR NOT (NEW.ended_at <=> OLD.ended_at)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_ALREADY_ENDED';
  END IF;
  IF OLD.ends_on IS NULL AND NEW.ends_on IS NOT NULL THEN
    SELECT role, status INTO v_role, v_status FROM accounts WHERE id = NEW.ended_by FOR SHARE;
    IF v_role IS NULL OR v_role <> 'ADMIN' OR v_status <> 'ACTIVE' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_ADMIN_REQUIRED: only an active ADMIN can end an assignment';
    END IF;
    IF NEW.ended_at IS NULL THEN
      SET NEW.ended_at = CURRENT_TIMESTAMP(6);
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_cba_bd BEFORE DELETE ON cashier_building_assignments FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ASSIGNMENT_HISTORY_READ_ONLY: end the assignment instead of deleting it';
END$$

-- Registration requests always start as PENDING with a login that is still free.
CREATE TRIGGER trg_crr_bi BEFORE INSERT ON cashier_registration_requests FOR EACH ROW
BEGIN
  DECLARE v_active BOOLEAN DEFAULT NULL;
  IF NEW.status <> 'PENDING' OR NEW.account_id IS NOT NULL OR NEW.reviewed_by IS NOT NULL
     OR NEW.approved_password_hash IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_MUST_START_PENDING';
  END IF;
  IF EXISTS (SELECT 1 FROM accounts WHERE login = NEW.requested_login) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_LOGIN_TAKEN';
  END IF;
  SELECT active INTO v_active FROM buildings WHERE id = NEW.requested_building_id;
  IF v_active IS NULL OR v_active = FALSE THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_BUILDING_INACTIVE';
  END IF;
END$$

CREATE TRIGGER trg_crr_bu BEFORE UPDATE ON cashier_registration_requests FOR EACH ROW
BEGIN
  DECLARE v_role VARCHAR(24) DEFAULT NULL;
  DECLARE v_status VARCHAR(24) DEFAULT NULL;
  DECLARE v_contact VARCHAR(180) DEFAULT NULL;
  DECLARE v_active BOOLEAN DEFAULT NULL;
  DECLARE v_account BIGINT DEFAULT NULL;

  -- Reviewed requests are final: repeated approval/rejection cannot create anything.
  IF OLD.status <> 'PENDING' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_ALREADY_REVIEWED';
  END IF;
  IF NEW.id <> OLD.id OR NEW.submitted_at <> OLD.submitted_at THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_IDENTITY_READ_ONLY';
  END IF;
  IF NEW.account_id IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_ACCOUNT_IS_GENERATED: do not set account_id';
  END IF;
  IF NOT (NEW.requested_login <=> OLD.requested_login)
     AND EXISTS (SELECT 1 FROM accounts WHERE login = NEW.requested_login) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_LOGIN_TAKEN';
  END IF;

  IF NEW.status IN ('APPROVED', 'REJECTED') THEN
    IF NOT (NEW.requested_login <=> OLD.requested_login) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_LOGIN_CHANGED_DURING_REVIEW';
    END IF;
    SELECT role, status, contact INTO v_role, v_status, v_contact
    FROM accounts WHERE id = NEW.reviewed_by FOR SHARE;
    IF v_role IS NULL OR v_role <> 'ADMIN' OR v_status <> 'ACTIVE' THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_ADMIN_REQUIRED: reviewer must be an active ADMIN';
    END IF;
    -- The applicant has no account yet; reject reviews by an account sharing the
    -- applicant's contact, i.e. the applicant acting through another login.
    IF v_contact IS NOT NULL AND (v_contact = NEW.email OR v_contact = NEW.phone) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_SELF_REVIEW';
    END IF;
    IF NEW.reviewed_at IS NULL THEN
      SET NEW.reviewed_at = CURRENT_TIMESTAMP(6);
    END IF;
  END IF;

  IF NEW.status = 'REJECTED' THEN
    IF NEW.rejection_reason IS NULL OR CHAR_LENGTH(TRIM(NEW.rejection_reason)) = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_REJECTION_REASON_REQUIRED';
    END IF;
    SET NEW.approved_password_hash = NULL;
    INSERT INTO audit_events (actor_id, recorded_at, action, resource_type, resource_id, metadata)
    VALUES (NEW.reviewed_by, CURRENT_TIMESTAMP(6), 'REJECT_CASHIER_REGISTRATION',
            'CASHIER_REGISTRATION', NEW.id, JSON_OBJECT('login', NEW.requested_login));
  ELSEIF NEW.status = 'APPROVED' THEN
    IF NEW.approved_password_hash IS NULL
       OR NOT REGEXP_LIKE(NEW.approved_password_hash, '^[{]bcrypt[}][$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$', 'c') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_PASSWORD_HASH_REQUIRED: provide a {bcrypt} hash from the backend PasswordEncoder';
    END IF;
    SELECT active INTO v_active FROM buildings WHERE id = NEW.requested_building_id FOR SHARE;
    IF v_active IS NULL OR v_active = FALSE THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_BUILDING_INACTIVE';
    END IF;
    IF EXISTS (SELECT 1 FROM accounts WHERE login = NEW.requested_login) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_LOGIN_TAKEN';
    END IF;
    -- accounts.login UNIQUE remains the final guard against concurrent approvals.
    INSERT INTO accounts (login, password_hash, display_name, contact, role, status, created_by)
    VALUES (NEW.requested_login, NEW.approved_password_hash, TRIM(NEW.full_name),
            COALESCE(NEW.email, NEW.phone), 'CASHIER', 'ACTIVE', NEW.reviewed_by);
    SET v_account = LAST_INSERT_ID();
    SET NEW.account_id = v_account;
    SET NEW.approved_password_hash = NULL;
    INSERT INTO cashier_building_assignments
      (cashier_id, building_id, starts_on, assigned_by, registration_request_id, note)
    VALUES (v_account, NEW.requested_building_id, DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR),
            NEW.reviewed_by, NEW.id, 'Phân công khi duyệt đăng ký');
    INSERT INTO audit_events (actor_id, recorded_at, action, resource_type, resource_id, metadata)
    VALUES (NEW.reviewed_by, CURRENT_TIMESTAMP(6), 'APPROVE_CASHIER_REGISTRATION',
            'CASHIER_REGISTRATION', NEW.id,
            JSON_OBJECT('accountId', v_account, 'buildingId', NEW.requested_building_id)),
           (NEW.reviewed_by, CURRENT_TIMESTAMP(6), 'CREATE_CASHIER', 'ACCOUNT', v_account,
            JSON_OBJECT('registrationRequestId', NEW.id));
  ELSEIF NEW.approved_password_hash IS NOT NULL OR NEW.reviewed_by IS NOT NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_REVIEW_FIELDS_REQUIRE_DECISION';
  ELSE
    SELECT active INTO v_active FROM buildings WHERE id = NEW.requested_building_id;
    IF v_active IS NULL OR v_active = FALSE THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_BUILDING_INACTIVE';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_crr_bd BEFORE DELETE ON cashier_registration_requests FOR EACH ROW
BEGIN
  IF OLD.status <> 'PENDING' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'REGISTRATION_ALREADY_REVIEWED: reviewed requests are kept as history';
  END IF;
END$$

DELIMITER ;
