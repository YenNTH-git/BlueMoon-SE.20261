ALTER TABLE charges
  ADD COLUMN household_label_snapshot VARCHAR(150) NULL,
  ADD COLUMN fee_unit_snapshot VARCHAR(40) NULL;

CREATE TABLE billing_generation_issues (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  period_id BIGINT NOT NULL,
  apartment_code VARCHAR(32) NULL,
  fee_name VARCHAR(150) NULL,
  issue_code VARCHAR(32) NOT NULL,
  message VARCHAR(500) NOT NULL,
  requires_confirmation BOOLEAN NOT NULL,
  CONSTRAINT fk_generation_issue_period FOREIGN KEY (period_id) REFERENCES billing_periods(id),
  INDEX idx_generation_issue_period (period_id, id)
);

CREATE SQL SECURITY INVOKER VIEW mandatory_charge_debt AS
SELECT c.id AS charge_id, c.period_id, c.apartment_id, c.household_id, c.amount,
       COALESCE(paid.amount, 0) AS paid,
       GREATEST(c.amount - COALESCE(paid.amount, 0), 0) AS balance
FROM charges c JOIN fee_types f ON f.id = c.fee_type_id AND f.nature = 'MANDATORY'
LEFT JOIN (
    SELECT p.charge_id, SUM(p.amount) AS amount FROM payments p
    WHERE p.charge_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM payment_reversals r WHERE r.payment_id = p.id)
    GROUP BY p.charge_id
) paid ON paid.charge_id = c.id;
