-- V17: read models for the backend. All views are SQL SECURITY INVOKER (like V9/V10),
-- hold no data of their own and reuse resident_effective_status / mandatory_charge_debt
-- so every screen reads one definition of "present resident" and "balance".
-- "Today" is the Vietnam calendar day: DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR).

-- Residency counters per household (current and historical households alike).
--   present_count    effective status is not DEPARTURE (includes temporary absence)
--   permanent_count  PERMANENT, not departed and not temporarily absent
--   temporary_count  temporary stay event in effect, or TEMPORARY residency type
--   absent_count     temporary absence in effect
CREATE SQL SECURITY INVOKER VIEW household_residency_summary AS
SELECT h.id AS household_id,
       h.apartment_id,
       h.label,
       h.started_on,
       h.ended_on,
       (h.ended_on IS NULL AND h.started_on <= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)) AS is_current,
       h.head_resident_id,
       head.full_name AS head_name,
       COUNT(r.id) AS resident_count,
       COALESCE(SUM(s.effective_status <> 'DEPARTURE'), 0) AS present_count,
       COALESCE(SUM(r.residency_type = 'PERMANENT' AND s.effective_status NOT IN ('DEPARTURE', 'TEMP_ABSENCE')), 0) AS permanent_count,
       COALESCE(SUM(s.effective_status NOT IN ('DEPARTURE', 'TEMP_ABSENCE')
                    AND (s.effective_status = 'TEMP_STAY' OR r.residency_type = 'TEMPORARY')), 0) AS temporary_count,
       COALESCE(SUM(s.effective_status = 'TEMP_ABSENCE'), 0) AS absent_count
FROM households h
LEFT JOIN residents head ON head.id = h.head_resident_id
LEFT JOIN residents r ON r.household_id = h.id AND r.deleted_at IS NULL
LEFT JOIN resident_effective_status s ON s.resident_id = r.id
GROUP BY h.id, h.apartment_id, h.label, h.started_on, h.ended_on, h.head_resident_id, head.full_name;

-- Mandatory balance per apartment and period, with a payment status for filters.
CREATE SQL SECURITY INVOKER VIEW apartment_period_debt AS
SELECT d.apartment_id,
       a.building_id,
       d.period_id,
       p.billing_month,
       p.status AS period_status,
       SUM(d.amount) AS charged,
       SUM(d.paid) AS paid,
       SUM(d.balance) AS balance,
       CASE WHEN SUM(d.balance) = 0 THEN 'PAID'
            WHEN SUM(d.paid) = 0 THEN 'UNPAID'
            ELSE 'PARTIAL' END AS payment_status
FROM mandatory_charge_debt d
JOIN apartments a ON a.id = d.apartment_id
JOIN billing_periods p ON p.id = d.period_id
GROUP BY d.apartment_id, a.building_id, d.period_id, p.billing_month, p.status;

-- One row per apartment: building, current household, head, counters and money totals.
CREATE SQL SECURITY INVOKER VIEW apartment_profiles AS
SELECT a.id AS apartment_id,
       a.code AS apartment_code,
       a.building_id,
       b.code AS building_code,
       b.name AS building_name,
       a.floor,
       a.area_m2,
       a.occupancy_status,
       hs.household_id AS current_household_id,
       hs.label AS current_household_label,
       hs.started_on AS household_started_on,
       hs.head_resident_id,
       hs.head_name,
       COALESCE(hs.present_count, 0) AS present_count,
       COALESCE(hs.permanent_count, 0) AS permanent_count,
       COALESCE(hs.temporary_count, 0) AS temporary_count,
       COALESCE(hs.absent_count, 0) AS absent_count,
       COALESCE(debt.charged, 0) AS total_charged,
       COALESCE(debt.paid, 0) AS total_paid,
       COALESCE(debt.balance, 0) AS total_balance,
       COALESCE(gift.amount, 0) AS total_contributed
FROM apartments a
JOIN buildings b ON b.id = a.building_id
LEFT JOIN household_residency_summary hs ON hs.apartment_id = a.id AND hs.ended_on IS NULL
LEFT JOIN (
  SELECT apartment_id, SUM(charged) AS charged, SUM(paid) AS paid, SUM(balance) AS balance
  FROM apartment_period_debt GROUP BY apartment_id
) debt ON debt.apartment_id = a.id
LEFT JOIN (
  SELECT COALESCE(p.apartment_id, h.apartment_id) AS apartment_id, SUM(p.amount) AS amount
  FROM payments p
  LEFT JOIN households h ON h.id = p.contribution_household_id
  WHERE p.campaign_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM payment_reversals r WHERE r.payment_id = p.id)
  GROUP BY COALESCE(p.apartment_id, h.apartment_id)
) gift ON gift.apartment_id = a.id;

-- Mandatory debt and collection progress per building and period.
CREATE SQL SECURITY INVOKER VIEW building_period_debt AS
SELECT b.id AS building_id,
       b.code AS building_code,
       d.period_id,
       d.billing_month,
       d.period_status,
       COUNT(*) AS apartment_count,
       SUM(d.charged) AS charged,
       SUM(d.paid) AS paid,
       SUM(d.balance) AS balance,
       SUM(d.payment_status = 'PAID') AS paid_apartments,
       SUM(d.payment_status = 'PARTIAL') AS partial_apartments,
       SUM(d.payment_status = 'UNPAID') AS unpaid_apartments
FROM apartment_period_debt d
JOIN buildings b ON b.id = d.building_id
GROUP BY b.id, b.code, d.period_id, d.billing_month, d.period_status;

-- Occupancy and residency headcount per building (current households only).
CREATE SQL SECURITY INVOKER VIEW building_occupancy AS
SELECT b.id AS building_id,
       b.code AS building_code,
       b.name AS building_name,
       b.active,
       COUNT(a.id) AS apartment_count,
       COALESCE(SUM(a.occupancy_status = 'OCCUPIED'), 0) AS occupied_count,
       COALESCE(SUM(a.occupancy_status = 'VACANT'), 0) AS vacant_count,
       COALESCE(SUM(a.id IS NOT NULL AND a.occupancy_status IS NULL), 0) AS review_count,
       COALESCE(SUM(hs.present_count), 0) AS present_count,
       COALESCE(SUM(hs.permanent_count), 0) AS permanent_count,
       COALESCE(SUM(hs.temporary_count), 0) AS temporary_count,
       COALESCE(SUM(hs.absent_count), 0) AS absent_count
FROM buildings b
LEFT JOIN apartments a ON a.building_id = b.id
LEFT JOIN household_residency_summary hs ON hs.apartment_id = a.id AND hs.ended_on IS NULL
GROUP BY b.id, b.code, b.name, b.active;

-- Payment ledger: one row per payment with short code, subject, building and cashier.
CREATE SQL SECURITY INVOKER VIEW payment_ledger AS
SELECT p.id AS payment_id,
       p.short_code,
       p.receipt_code,
       p.operation_id,
       IF(p.charge_id IS NOT NULL, 'MANDATORY', 'CONTRIBUTION') AS payment_kind,
       p.charge_id,
       c.period_id,
       bp.billing_month,
       p.campaign_id,
       COALESCE(p.apartment_id, c.apartment_id, h.apartment_id) AS apartment_id,
       a.code AS apartment_code,
       a.building_id,
       b.code AS building_code,
       p.amount,
       p.method,
       p.payer_name,
       p.received_at,
       DATE(TIMESTAMPADD(SECOND, UNIX_TIMESTAMP(p.received_at) + 25200, '1970-01-01 00:00:00')) AS received_on,
       p.recorded_by,
       acc.login AS recorded_by_login,
       COALESCE(p.collector_snapshot, acc.display_name) AS collector_name,
       (rv.id IS NOT NULL) AS reversed,
       rv.reversed_at
FROM payments p
LEFT JOIN charges c ON c.id = p.charge_id
LEFT JOIN billing_periods bp ON bp.id = c.period_id
LEFT JOIN households h ON h.id = p.contribution_household_id
LEFT JOIN apartments a ON a.id = COALESCE(p.apartment_id, c.apartment_id, h.apartment_id)
LEFT JOIN buildings b ON b.id = a.building_id
JOIN accounts acc ON acc.id = p.recorded_by
LEFT JOIN payment_reversals rv ON rv.payment_id = p.id;

-- Collections per Vietnam month and kind; reversals are reported separately.
CREATE SQL SECURITY INVOKER VIEW monthly_collection_summary AS
SELECT DATE_FORMAT(received_on, '%Y-%m') AS month,
       payment_kind,
       COUNT(*) AS payment_count,
       SUM(amount) AS gross_amount,
       SUM(IF(reversed, amount, 0)) AS reversed_amount,
       SUM(IF(reversed, 0, amount)) AS net_amount
FROM payment_ledger
GROUP BY DATE_FORMAT(received_on, '%Y-%m'), payment_kind;

CREATE SQL SECURITY INVOKER VIEW campaign_contribution_summary AS
SELECT g.id AS campaign_id,
       g.title,
       g.status,
       g.start_on,
       g.end_on,
       g.target,
       COUNT(p.id) AS payment_count,
       COUNT(DISTINCT IF(rv.id IS NULL, COALESCE(p.apartment_id, h.apartment_id), NULL)) AS contributing_apartments,
       COALESCE(SUM(IF(rv.id IS NULL, p.amount, 0)), 0) AS collected,
       COALESCE(SUM(IF(rv.id IS NULL, 0, p.amount)), 0) AS reversed_amount
FROM campaigns g
LEFT JOIN payments p ON p.campaign_id = g.id
LEFT JOIN households h ON h.id = p.contribution_household_id
LEFT JOIN payment_reversals rv ON rv.payment_id = p.id
GROUP BY g.id, g.title, g.status, g.start_on, g.end_on, g.target;

-- Assignment history with the state as of today; is_active drives authorisation.
CREATE SQL SECURITY INVOKER VIEW cashier_assignment_overview AS
SELECT cba.id AS assignment_id,
       cba.cashier_id,
       acc.login AS cashier_login,
       acc.display_name AS cashier_name,
       acc.status AS cashier_status,
       cba.building_id,
       b.code AS building_code,
       b.name AS building_name,
       cba.starts_on,
       cba.ends_on,
       (cba.starts_on <= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
        AND (cba.ends_on IS NULL OR cba.ends_on >= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR))) AS is_active,
       cba.assigned_by,
       cba.assigned_at,
       cba.ended_by,
       cba.ended_at,
       cba.registration_request_id,
       cba.note
FROM cashier_building_assignments cba
JOIN accounts acc ON acc.id = cba.cashier_id
JOIN buildings b ON b.id = cba.building_id;

-- Buildings an ACTIVE cashier may work in today. Backend scope checks read this.
CREATE SQL SECURITY INVOKER VIEW cashier_active_buildings AS
SELECT cba.cashier_id, cba.building_id
FROM cashier_building_assignments cba
JOIN accounts acc ON acc.id = cba.cashier_id AND acc.role = 'CASHIER' AND acc.status = 'ACTIVE'
JOIN buildings b ON b.id = cba.building_id AND b.active = TRUE
WHERE cba.starts_on <= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
  AND (cba.ends_on IS NULL OR cba.ends_on >= DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR));

CREATE SQL SECURITY INVOKER VIEW cashier_registration_overview AS
SELECT r.id AS request_id,
       r.full_name,
       r.requested_login,
       r.phone,
       r.email,
       r.requested_building_id,
       b.code AS building_code,
       b.name AS building_name,
       r.note,
       r.submitted_at,
       r.status,
       r.reviewed_by,
       reviewer.display_name AS reviewer_name,
       r.reviewed_at,
       r.rejection_reason,
       r.account_id,
       acc.status AS account_status
FROM cashier_registration_requests r
JOIN buildings b ON b.id = r.requested_building_id
LEFT JOIN accounts reviewer ON reviewer.id = r.reviewed_by
LEFT JOIN accounts acc ON acc.id = r.account_id;
