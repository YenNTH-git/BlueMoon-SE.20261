-- V12: buildings become a first-class entity and every apartment references one.
-- apartments.tower (V6) stays as a denormalised display column kept in sync with
-- buildings.code, so existing backend code, DTOs and tests keep working unchanged.

CREATE TABLE buildings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(16) NOT NULL,
  name VARCHAR(150) NOT NULL,
  description VARCHAR(500) NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_buildings_code UNIQUE (code),
  CONSTRAINT chk_buildings_code CHECK (REGEXP_LIKE(code, '^[A-Z0-9]{1,16}$', 'c')),
  CONSTRAINT chk_buildings_name CHECK (CHAR_LENGTH(TRIM(name)) > 0)
);

-- One building per distinct tower already recorded by V6 or by the backend.
INSERT INTO buildings (code, name)
SELECT DISTINCT UPPER(a.tower), CONCAT('Tòa ', UPPER(a.tower))
FROM apartments a
WHERE a.tower IS NOT NULL AND REGEXP_LIKE(a.tower, '^[A-Za-z0-9]{1,16}$');

-- Legacy apartments whose code never matched a tower pattern are parked in an inactive
-- placeholder for ADMIN review instead of guessing a building from free text.
INSERT INTO buildings (code, name, description, active)
SELECT 'UNASSIGNED', 'Chưa xác định tòa',
       'Căn cũ chưa xác định được tòa khi nâng cấp V12. ADMIN cần chuyển sang tòa đúng.', FALSE
WHERE EXISTS (SELECT 1 FROM apartments a
              WHERE a.tower IS NULL OR NOT REGEXP_LIKE(a.tower, '^[A-Za-z0-9]{1,16}$'));

ALTER TABLE apartments ADD COLUMN building_id BIGINT NULL AFTER code;

UPDATE apartments a
JOIN buildings b ON b.code = CASE
    WHEN a.tower IS NOT NULL AND REGEXP_LIKE(a.tower, '^[A-Za-z0-9]{1,16}$') THEN UPPER(a.tower)
    ELSE 'UNASSIGNED' END
SET a.building_id = b.id;

ALTER TABLE apartments
  MODIFY COLUMN building_id BIGINT NOT NULL,
  ADD CONSTRAINT fk_apartments_building FOREIGN KEY (building_id) REFERENCES buildings(id),
  ADD INDEX idx_apartments_building_floor (building_id, floor, code);

-- Compatibility bridge: the current backend inserts apartments with `tower` only.
-- Resolve (or register) the building from `tower`; when a caller already supplies
-- building_id, derive `tower` from it so the two columns never disagree.
DELIMITER $$

CREATE TRIGGER trg_apartments_building_bi BEFORE INSERT ON apartments FOR EACH ROW
BEGIN
  DECLARE v_building BIGINT DEFAULT NULL;
  DECLARE v_code VARCHAR(16) DEFAULT NULL;
  IF NEW.building_id IS NULL THEN
    IF NEW.tower IS NULL OR NOT REGEXP_LIKE(NEW.tower, '^[A-Za-z0-9]{1,16}$') THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_BUILDING_REQUIRED: apartment needs building_id or a valid tower code';
    END IF;
    SET v_code = UPPER(NEW.tower);
    INSERT IGNORE INTO buildings (code, name) VALUES (v_code, CONCAT('Tòa ', v_code));
    SELECT id INTO v_building FROM buildings WHERE code = v_code FOR SHARE;
    IF v_building IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_BUILDING_REQUIRED: building could not be resolved';
    END IF;
    SET NEW.building_id = v_building;
    SET NEW.tower = v_code;
  ELSE
    SELECT code INTO v_code FROM buildings WHERE id = NEW.building_id FOR SHARE;
    IF v_code IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_BUILDING_NOT_FOUND';
    END IF;
    SET NEW.tower = v_code;
  END IF;
END$$

CREATE TRIGGER trg_apartments_building_bu BEFORE UPDATE ON apartments FOR EACH ROW
BEGIN
  DECLARE v_code VARCHAR(16) DEFAULT NULL;
  IF NOT (NEW.building_id <=> OLD.building_id) THEN
    SELECT code INTO v_code FROM buildings WHERE id = NEW.building_id FOR SHARE;
    IF v_code IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_BUILDING_NOT_FOUND';
    END IF;
    SET NEW.tower = v_code;
  ELSEIF NOT (NEW.tower <=> OLD.tower) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_TOWER_READ_ONLY: change apartments.building_id instead';
  END IF;
END$$

DELIMITER ;
