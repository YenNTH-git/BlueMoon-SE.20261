ALTER TABLE residents ADD CONSTRAINT uq_resident_household UNIQUE (id, household_id);

ALTER TABLE households
  ADD COLUMN head_resident_id BIGINT NULL,
  ADD CONSTRAINT fk_household_head FOREIGN KEY (head_resident_id, id)
    REFERENCES residents (id, household_id);
