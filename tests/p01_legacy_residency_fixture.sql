-- Apply only on a disposable V5 schema after tests/brs_legacy_fixture.sql.
INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
SELECT r.id, 'ARRIVAL', '2026-01-02', NULL, CURRENT_TIMESTAMP(6), actor.id
FROM residents r JOIN households h ON h.id = r.household_id
JOIN apartments a ON a.id = h.apartment_id JOIN accounts actor ON actor.login = 'brs_admin'
WHERE a.code = 'LEGACY-1203';

INSERT INTO residency_events (resident_id, event_type, start_on, end_on, recorded_at, recorded_by)
SELECT r.id, 'TEMP_ABSENCE', '2026-01-03', '2026-01-05', CURRENT_TIMESTAMP(6), actor.id
FROM residents r JOIN households h ON h.id = r.household_id
JOIN apartments a ON a.id = h.apartment_id JOIN accounts actor ON actor.login = 'brs_admin'
WHERE a.code = 'LEGACY-1203';

UPDATE residents r JOIN households h ON h.id = r.household_id
JOIN apartments a ON a.id = h.apartment_id
SET r.current_status = 'TEMP_ABSENCE' WHERE a.code = 'LEGACY-1203';
