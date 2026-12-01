CREATE TABLE accounts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  login VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  contact VARCHAR(180),
  role VARCHAR(24) NOT NULL CHECK (role IN ('ADMIN', 'CASHIER')),
  status VARCHAR(24) NOT NULL CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_by BIGINT,
  FOREIGN KEY (created_by) REFERENCES accounts(id)
);

CREATE TABLE apartments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  floor INT NOT NULL,
  area_m2 DECIMAL(10,2) NOT NULL CHECK (area_m2 > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE households (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  apartment_id BIGINT NOT NULL,
  label VARCHAR(150) NOT NULL,
  started_on DATE NOT NULL,
  ended_on DATE,
  active_apartment_id BIGINT GENERATED ALWAYS AS (CASE WHEN ended_on IS NULL THEN apartment_id END) STORED UNIQUE,
  CHECK (ended_on IS NULL OR ended_on >= started_on),
  FOREIGN KEY (apartment_id) REFERENCES apartments(id),
  INDEX idx_household_period (apartment_id, started_on)
);

CREATE TABLE residents (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  household_id BIGINT NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  current_status VARCHAR(32) NOT NULL,
  FOREIGN KEY (household_id) REFERENCES households(id),
  INDEX idx_resident_household_name (household_id, full_name)
);

CREATE TABLE residency_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  resident_id BIGINT NOT NULL,
  event_type VARCHAR(24) NOT NULL CHECK (event_type IN ('ARRIVAL','DEPARTURE','TEMP_STAY','TEMP_ABSENCE')),
  start_on DATE NOT NULL,
  end_on DATE,
  recorded_at TIMESTAMP(6) NOT NULL,
  recorded_by BIGINT NOT NULL,
  CHECK (end_on IS NULL OR end_on >= start_on),
  FOREIGN KEY (resident_id) REFERENCES residents(id),
  FOREIGN KEY (recorded_by) REFERENCES accounts(id),
  INDEX idx_residency_timeline (resident_id, start_on, id)
);
