CREATE TABLE fee_types (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  nature VARCHAR(24) NOT NULL CHECK (nature IN ('MANDATORY','VOLUNTARY')),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE fee_rates (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  fee_type_id BIGINT NOT NULL,
  effective_month DATE NOT NULL CHECK (DAYOFMONTH(effective_month) = 1),
  unit_price DECIMAL(16,4) NOT NULL CHECK (unit_price > 0),
  created_by BIGINT NOT NULL,
  FOREIGN KEY (fee_type_id) REFERENCES fee_types(id),
  FOREIGN KEY (created_by) REFERENCES accounts(id),
  UNIQUE (fee_type_id, effective_month)
);

CREATE TABLE billing_periods (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  billing_month DATE NOT NULL UNIQUE CHECK (DAYOFMONTH(billing_month) = 1),
  status VARCHAR(24) NOT NULL CHECK (status IN ('DRAFT','FINALIZED')),
  due_on DATE NOT NULL,
  revision BIGINT NOT NULL DEFAULT 0,
  finalized_at TIMESTAMP(6),
  finalized_by BIGINT,
  FOREIGN KEY (finalized_by) REFERENCES accounts(id),
  CHECK ((status = 'FINALIZED' AND finalized_at IS NOT NULL AND finalized_by IS NOT NULL)
    OR (status = 'DRAFT' AND finalized_at IS NULL AND finalized_by IS NULL))
);

CREATE TABLE charges (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  period_id BIGINT NOT NULL,
  apartment_id BIGINT NOT NULL,
  household_id BIGINT NOT NULL,
  fee_type_id BIGINT NOT NULL,
  fee_rate_id BIGINT NOT NULL,
  area_snapshot DECIMAL(10,2) NOT NULL CHECK (area_snapshot > 0),
  rate_snapshot DECIMAL(16,4) NOT NULL CHECK (rate_snapshot > 0),
  fee_name_snapshot VARCHAR(150) NOT NULL,
  amount DECIMAL(18,0) NOT NULL CHECK (amount >= 0),
  FOREIGN KEY (period_id) REFERENCES billing_periods(id),
  FOREIGN KEY (apartment_id) REFERENCES apartments(id),
  FOREIGN KEY (household_id) REFERENCES households(id),
  FOREIGN KEY (fee_type_id) REFERENCES fee_types(id),
  FOREIGN KEY (fee_rate_id) REFERENCES fee_rates(id),
  UNIQUE (period_id, apartment_id, fee_type_id),
  INDEX idx_charge_apartment_period (apartment_id, period_id)
);

CREATE TABLE campaigns (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  fee_type_id BIGINT NOT NULL,
  title VARCHAR(150) NOT NULL,
  start_on DATE NOT NULL,
  end_on DATE,
  status VARCHAR(24) NOT NULL CHECK (status IN ('OPEN','CLOSED')),
  CHECK (end_on IS NULL OR end_on >= start_on),
  FOREIGN KEY (fee_type_id) REFERENCES fee_types(id)
);

CREATE TABLE audit_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id BIGINT NOT NULL,
  recorded_at TIMESTAMP(6) NOT NULL,
  action VARCHAR(48) NOT NULL,
  resource_type VARCHAR(48) NOT NULL,
  resource_id BIGINT NOT NULL,
  metadata JSON,
  FOREIGN KEY (actor_id) REFERENCES accounts(id),
  INDEX idx_audit_resource (resource_type, resource_id, recorded_at)
);
