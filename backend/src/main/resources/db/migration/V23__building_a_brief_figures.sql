-- Building A as described in the brief: started in 2021, completed in 2023 at the Văn Phú
-- crossroads, on a 450 m² site with 30 floors. Floor 1 is the kiosk floor, floors 2–5 are
-- the 4 podium floors, floors 6–29 are the 24 residential floors and floor 30 is the
-- penthouse. Existing apartments, codes, charges and receipts stay as is.
ALTER TABLE buildings
  ADD COLUMN location VARCHAR(255) NULL AFTER description,
  ADD COLUMN construction_start_year SMALLINT NULL AFTER location,
  ADD COLUMN completion_year SMALLINT NULL AFTER construction_start_year,
  ADD COLUMN site_area_m2 DECIMAL(10,2) NULL AFTER completion_year,
  ADD COLUMN total_floors INT NULL AFTER site_area_m2,
  ADD COLUMN kiosk_floors INT NULL AFTER total_floors,
  ADD COLUMN podium_floors INT NULL AFTER kiosk_floors,
  ADD COLUMN residential_floors INT NULL AFTER podium_floors,
  ADD COLUMN penthouse_floors INT NULL AFTER residential_floors;

UPDATE buildings
SET location = 'Ngã tư Văn Phú', construction_start_year = 2021, completion_year = 2023,
    site_area_m2 = 450.00, total_floors = 30,
    kiosk_floors = 1, podium_floors = 4, residential_floors = 24, penthouse_floors = 1,
    description = 'Khu đất 450 m², 30 tầng: tầng 1 kiot, 4 tầng đế (2–5), 24 tầng nhà ở (6–29), 1 tầng penthouse (30)'
WHERE code = 'A';

ALTER TABLE buildings ADD CONSTRAINT chk_building_floor_layout CHECK (
  total_floors IS NULL
  OR total_floors = kiosk_floors + podium_floors + residential_floors + penthouse_floors
);
ALTER TABLE buildings ADD CONSTRAINT chk_building_a_brief_figures CHECK (
  code <> 'A' OR (
    site_area_m2 = 450.00 AND total_floors = 30 AND kiosk_floors = 1 AND podium_floors = 4
    AND residential_floors = 24 AND penthouse_floors = 1
    AND construction_start_year = 2021 AND completion_year = 2023
  )
);

-- Derived from the floor, so it cannot drift from the brief's layout.
ALTER TABLE apartments ADD COLUMN floor_zone VARCHAR(16) GENERATED ALWAYS AS (
  CASE
    WHEN floor = 1 THEN 'KIOSK'
    WHEN floor BETWEEN 2 AND 5 THEN 'PODIUM'
    WHEN floor = 30 THEN 'PENTHOUSE'
    ELSE 'RESIDENTIAL'
  END
) STORED AFTER floor;
CREATE INDEX idx_apartments_floor_zone ON apartments (floor_zone);

-- New or resized apartments must fit on the 450 m² site, one floor at a time. Rows recorded
-- before V23 are not rejected retroactively; the floor usage view shows any excess.
-- The backend locks building A before creating an apartment, so concurrent creates on
-- the same floor are checked one after another.
DELIMITER $$

CREATE TRIGGER trg_apartments_floor_area_bi BEFORE INSERT ON apartments FOR EACH ROW
FOLLOWS trg_apartments_building_bi
BEGIN
  DECLARE v_site DECIMAL(10,2) DEFAULT NULL;
  DECLARE v_used DECIMAL(12,2) DEFAULT 0;
  SELECT site_area_m2 INTO v_site FROM buildings WHERE id = NEW.building_id;
  IF v_site IS NOT NULL THEN
    IF NEW.area_m2 > v_site THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_AREA_EXCEEDS_SITE: apartment area exceeds the 450 m2 site';
    END IF;
    SELECT COALESCE(SUM(area_m2), 0) INTO v_used FROM apartments
    WHERE building_id = NEW.building_id AND floor = NEW.floor;
    IF v_used + NEW.area_m2 > v_site THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FLOOR_AREA_EXCEEDS_SITE: apartments on this floor exceed the 450 m2 site';
    END IF;
  END IF;
END$$

CREATE TRIGGER trg_apartments_floor_area_bu BEFORE UPDATE ON apartments FOR EACH ROW
FOLLOWS trg_apartments_building_bu
BEGIN
  DECLARE v_site DECIMAL(10,2) DEFAULT NULL;
  DECLARE v_used DECIMAL(12,2) DEFAULT 0;
  IF NEW.area_m2 <> OLD.area_m2 OR NEW.floor <> OLD.floor OR NEW.building_id <> OLD.building_id THEN
    SELECT site_area_m2 INTO v_site FROM buildings WHERE id = NEW.building_id;
    IF v_site IS NOT NULL THEN
      IF NEW.area_m2 > v_site THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'APARTMENT_AREA_EXCEEDS_SITE: apartment area exceeds the 450 m2 site';
      END IF;
      SELECT COALESCE(SUM(area_m2), 0) INTO v_used FROM apartments
      WHERE building_id = NEW.building_id AND floor = NEW.floor AND id <> OLD.id;
      IF v_used + NEW.area_m2 > v_site THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FLOOR_AREA_EXCEEDS_SITE: apartments on this floor exceed the 450 m2 site';
      END IF;
    END IF;
  END IF;
END$$

DELIMITER ;

-- One row per floor of building A, including floors that have no apartment yet.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW building_floor_usage AS
WITH RECURSIVE floor_number (floor) AS (
  SELECT 1 UNION ALL SELECT floor + 1 FROM floor_number WHERE floor < 30
)
SELECT b.code AS building_code, f.floor,
       CASE
         WHEN f.floor = 1 THEN 'KIOSK'
         WHEN f.floor BETWEEN 2 AND 5 THEN 'PODIUM'
         WHEN f.floor = 30 THEN 'PENTHOUSE'
         ELSE 'RESIDENTIAL'
       END AS floor_zone,
       COUNT(a.id) AS apartment_count,
       COALESCE(SUM(a.area_m2), 0) AS used_area_m2,
       b.site_area_m2,
       b.site_area_m2 - COALESCE(SUM(a.area_m2), 0) AS free_area_m2
FROM buildings b
JOIN floor_number f ON f.floor <= b.total_floors
LEFT JOIN apartments a ON a.building_id = b.id AND a.floor = f.floor
WHERE b.code = 'A'
GROUP BY b.code, f.floor, b.site_area_m2;
