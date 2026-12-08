-- V16: database-level guards for billing history. The current backend already follows
-- these rules (fee_rates are insert-only, finalized periods are terminal, charges are
-- only generated into DRAFT periods); the triggers stop ad-hoc SQL from breaking them.

DELIMITER $$

-- A price version that priced any charge is history: no edit, no delete.
CREATE TRIGGER trg_fee_rates_history_bu BEFORE UPDATE ON fee_rates FOR EACH ROW
BEGIN
  IF (NEW.unit_price <> OLD.unit_price OR NEW.effective_month <> OLD.effective_month
      OR NEW.fee_type_id <> OLD.fee_type_id)
     AND EXISTS (SELECT 1 FROM charges c WHERE c.fee_rate_id = OLD.id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FEE_RATE_IN_USE: add a new effective month instead of editing';
  END IF;
END$$

-- A fee type that has charges, rates or payments is protected by FKs (RESTRICT);
-- this trigger also keeps its identity and nature stable for historical reports.
CREATE TRIGGER trg_fee_types_history_bu BEFORE UPDATE ON fee_types FOR EACH ROW
BEGIN
  IF (NEW.code <> OLD.code OR NEW.nature <> OLD.nature)
     AND (EXISTS (SELECT 1 FROM charges c WHERE c.fee_type_id = OLD.id)
          OR EXISTS (SELECT 1 FROM campaigns g WHERE g.fee_type_id = OLD.id)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FEE_TYPE_IN_USE: code and nature are fixed once used';
  END IF;
END$$

CREATE TRIGGER trg_billing_periods_final_bu BEFORE UPDATE ON billing_periods FOR EACH ROW
BEGIN
  IF OLD.status = 'FINALIZED' AND (NEW.status <> 'FINALIZED'
      OR NEW.billing_month <> OLD.billing_month
      OR NOT (NEW.finalized_at <=> OLD.finalized_at)
      OR NOT (NEW.finalized_by <=> OLD.finalized_by)) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PERIOD_FINALIZED: a finalized billing period cannot be reopened or moved';
  END IF;
END$$

CREATE TRIGGER trg_billing_periods_no_delete BEFORE DELETE ON billing_periods FOR EACH ROW
BEGIN
  IF OLD.status = 'FINALIZED' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PERIOD_FINALIZED: finalized billing periods are kept as history';
  END IF;
END$$

CREATE TRIGGER trg_charges_final_bi BEFORE INSERT ON charges FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM billing_periods p WHERE p.id = NEW.period_id AND p.status = 'FINALIZED') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PERIOD_FINALIZED: cannot add charges to a finalized period';
  END IF;
END$$

CREATE TRIGGER trg_charges_final_bu BEFORE UPDATE ON charges FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM billing_periods p WHERE p.id = OLD.period_id AND p.status = 'FINALIZED') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'PERIOD_FINALIZED: charges of a finalized period are immutable';
  END IF;
END$$

CREATE TRIGGER trg_charges_final_bd BEFORE DELETE ON charges FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM billing_periods p WHERE p.id = OLD.period_id AND p.status = 'FINALIZED')
     OR EXISTS (SELECT 1 FROM payments x WHERE x.charge_id = OLD.id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'CHARGE_HISTORY_READ_ONLY: finalized or paid charges are never deleted';
  END IF;
END$$

DELIMITER ;
