-- Keep all entity IDs and recorded receipts. Assign a free number on the same floor
-- to legacy apartments whose code would not be valid in the single-building model.
ALTER TABLE apartments ADD CONSTRAINT chk_apartment_floor_1_30 CHECK (floor BETWEEN 1 AND 30);

CREATE TABLE apartment_code_history (
  apartment_id BIGINT PRIMARY KEY,
  previous_code VARCHAR(32) NOT NULL UNIQUE,
  new_code VARCHAR(32) NOT NULL UNIQUE,
  FOREIGN KEY (apartment_id) REFERENCES apartments(id)
);

START TRANSACTION;

INSERT INTO buildings (code,name,description,active)
VALUES ('A','Tòa A','Tòa nhà 30 tầng',TRUE)
ON DUPLICATE KEY UPDATE name='Tòa A',description='Tòa nhà 30 tầng',active=TRUE;

SET @v22_building_a = (SELECT id FROM buildings WHERE code='A');

INSERT INTO apartment_code_history (apartment_id,previous_code,new_code)
WITH RECURSIVE unit_number(n) AS (
  SELECT 1 UNION ALL SELECT n+1 FROM unit_number WHERE n<99
), unchanged AS (
  SELECT id,code,floor FROM apartments
  WHERE REGEXP_LIKE(code,'^A-[1-9][0-9]{2,3}$','c')
    AND code=CONCAT('A-',floor,RIGHT(code,2)) AND RIGHT(code,2)<>'00'
), renumber AS (
  SELECT a.id,a.code,a.floor,ROW_NUMBER() OVER (PARTITION BY a.floor ORDER BY a.code,a.id) AS slot_number
  FROM apartments a LEFT JOIN unchanged u ON u.id=a.id WHERE u.id IS NULL
), slots AS (
  SELECT f.floor,CONCAT('A-',f.floor,LPAD(n,2,'0')) AS code,
    ROW_NUMBER() OVER (PARTITION BY f.floor ORDER BY n) AS slot_number
  FROM (SELECT DISTINCT floor FROM renumber) f CROSS JOIN unit_number
  LEFT JOIN unchanged u ON u.code=CONCAT('A-',f.floor,LPAD(n,2,'0'))
  WHERE u.id IS NULL
)
SELECT r.id,r.code,s.code FROM renumber r LEFT JOIN slots s ON s.floor=r.floor AND s.slot_number=r.slot_number;

UPDATE apartments a JOIN apartment_code_history h ON h.apartment_id=a.id
SET a.code=CONCAT('~V22-',a.id);
UPDATE apartments a JOIN apartment_code_history h ON h.apartment_id=a.id
SET a.code=h.new_code;
UPDATE apartments SET building_id=@v22_building_a WHERE building_id<>@v22_building_a;

-- Move pending applications only. Reviewed applications and former assignments stay
-- attributable to the original building in the historical views.
UPDATE cashier_registration_requests SET requested_building_id=@v22_building_a
WHERE status='PENDING' AND requested_building_id<>@v22_building_a;

SET @v22_today = DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR);
SET @v22_admin = (SELECT MIN(id) FROM accounts WHERE role='ADMIN' AND status='ACTIVE');

-- Materialize the recipients first because the V13 insert trigger locks accounts.
SET @v22_assignments = (
  SELECT COALESCE(JSON_ARRAYAGG(JSON_OBJECT('cashierId',cashier_id,'startsOn',starts_on)),JSON_ARRAY())
  FROM (
    SELECT previous_assignment.cashier_id,GREATEST(@v22_today,MIN(previous_assignment.starts_on)) AS starts_on
    FROM cashier_building_assignments previous_assignment
    JOIN accounts u ON u.id=previous_assignment.cashier_id AND u.status<>'DELETED'
    WHERE @v22_admin IS NOT NULL AND previous_assignment.building_id<>@v22_building_a
      AND (previous_assignment.ends_on IS NULL OR previous_assignment.ends_on>=@v22_today)
      AND NOT EXISTS (
        SELECT 1 FROM cashier_building_assignments assigned
        WHERE assigned.cashier_id=previous_assignment.cashier_id AND assigned.building_id=@v22_building_a
          AND (assigned.ends_on IS NULL OR assigned.ends_on>=@v22_today)
      )
    GROUP BY previous_assignment.cashier_id
  ) scope
);

INSERT INTO cashier_building_assignments (cashier_id,building_id,starts_on,assigned_by,note)
SELECT cashier_id,@v22_building_a,starts_on,@v22_admin,'Chuyển phạm vi sang tòa A'
FROM JSON_TABLE(@v22_assignments,'$[*]' COLUMNS (
  cashier_id BIGINT PATH '$.cashierId', starts_on DATE PATH '$.startsOn'
)) recipients;

UPDATE cashier_building_assignments
SET ends_on=GREATEST(starts_on,@v22_today - INTERVAL 1 DAY),ended_by=@v22_admin
WHERE building_id<>@v22_building_a AND ends_on IS NULL AND @v22_admin IS NOT NULL;
UPDATE buildings SET active=FALSE WHERE code<>'A' AND active=TRUE;

COMMIT;

ALTER TABLE buildings ADD CONSTRAINT chk_building_a_only CHECK (active = (code = 'A'));
ALTER TABLE apartments ADD CONSTRAINT chk_apartment_a_30_floors CHECK (
  tower IS NOT NULL AND tower='A'
  AND REGEXP_LIKE(code,'^A-[1-9][0-9]{2,3}$','c')
  AND code=CONCAT('A-',floor,RIGHT(code,2)) AND RIGHT(code,2)<>'00'
);
