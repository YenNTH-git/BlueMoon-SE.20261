CREATE SQL SECURITY INVOKER VIEW resident_effective_status AS
SELECT r.id AS resident_id,
       COALESCE(
           (SELECT e.event_type FROM residency_events e
            WHERE e.resident_id = r.id
              AND e.start_on <= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
              AND (e.end_on IS NULL OR e.end_on >= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR))
            ORDER BY e.start_on DESC, e.id DESC LIMIT 1),
           CASE WHEN r.current_status IN ('ARRIVAL','DEPARTURE') THEN r.current_status ELSE 'RECORDED' END
       ) AS effective_status
FROM residents r;

-- Flag a conflicting occupancy for review without inventing any event or dates.
UPDATE apartments a
SET a.occupancy_status = NULL
WHERE a.occupancy_status = 'OCCUPIED'
  AND NOT EXISTS (
      SELECT 1 FROM households h JOIN residents r ON r.household_id = h.id
      JOIN resident_effective_status s ON s.resident_id = r.id
      WHERE h.apartment_id = a.id AND h.ended_on IS NULL AND r.deleted_at IS NULL
        AND s.effective_status <> 'DEPARTURE'
  );

-- Only newly generated charges have a name known at generation time.
ALTER TABLE charges ADD COLUMN head_name_snapshot VARCHAR(150) NULL;
