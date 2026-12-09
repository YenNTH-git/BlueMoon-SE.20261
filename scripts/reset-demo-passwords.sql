-- Reset every usable account of a DEMO schema to the shared demo password.
-- Accounts keep their status: LOCKED stays locked, DELETED accounts are not touched.
-- Payments, audit history and assignments are not modified. Old sessions are revoked
-- (auth_revision + 1), exactly like an ADMIN password reset in the application.
--
-- Refuses to run unless the schema was created by scripts/seed-demo.sql (DEMO_SEED marker),
-- @bluemoon_demo_confirm equals the current schema and @bluemoon_demo_password_hash holds
-- a {bcrypt} hash from scripts/New-BlueMoonDemoPasswordSql.ps1.
--
--   mysql> USE bluemoon_demo;
--   mysql> <paste SET @bluemoon_demo_password_hash = ...; printed by the PowerShell script>
--   mysql> SET @bluemoon_demo_confirm = 'bluemoon_demo';
--   mysql> source D:/BlueMoon-SE.20261/scripts/reset-demo-passwords.sql

DROP PROCEDURE IF EXISTS bluemoon_reset_demo_passwords;

DELIMITER $$
CREATE PROCEDURE bluemoon_reset_demo_passwords()
BEGIN
  DECLARE v_admin BIGINT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF DATABASE() IS NULL OR CONVERT(COALESCE(@bluemoon_demo_confirm, '') USING utf8mb4) <> DATABASE() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Reset aborted: run USE <demo schema>; then SET @bluemoon_demo_confirm = ''<demo schema>'';';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM audit_events WHERE action = 'DEMO_SEED' AND resource_type = 'SCHEMA') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Reset aborted: this schema was not created by scripts/seed-demo.sql.';
  END IF;
  IF COALESCE(REGEXP_LIKE(CONVERT(COALESCE(@bluemoon_demo_password_hash, '') USING utf8mb4),
                          '^[{]bcrypt[}][$]2[aby][$][0-9]{2}[$][./A-Za-z0-9]{53}$', 'c'), 0) = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Reset aborted: set @bluemoon_demo_password_hash from scripts/New-BlueMoonDemoPasswordSql.ps1 first.';
  END IF;
  SELECT MIN(id) INTO v_admin FROM accounts WHERE role = 'ADMIN' AND status = 'ACTIVE' AND deleted_at IS NULL;

  START TRANSACTION;
  UPDATE accounts SET password_hash = @bluemoon_demo_password_hash, auth_revision = auth_revision + 1
  WHERE status IN ('ACTIVE', 'LOCKED') AND deleted_at IS NULL;
  INSERT INTO audit_events (actor_id, recorded_at, action, resource_type, resource_id, metadata)
  VALUES (v_admin, CURRENT_TIMESTAMP(6), 'RESET_DEMO_PASSWORDS', 'SCHEMA', 0,
          JSON_OBJECT('accounts', ROW_COUNT()));
  COMMIT;
END$$
DELIMITER ;

CALL bluemoon_reset_demo_passwords();
DROP PROCEDURE IF EXISTS bluemoon_reset_demo_passwords;
SET @bluemoon_demo_password_hash = NULL, @bluemoon_demo_confirm = NULL;

SELECT login, role, status FROM accounts WHERE deleted_at IS NULL ORDER BY role, login;
