CREATE TABLE payment_operations (
  operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  owner_id BIGINT NOT NULL,
  closed_at TIMESTAMP(6) NULL,
  CONSTRAINT fk_payment_operation_owner FOREIGN KEY (owner_id) REFERENCES accounts(id),
  UNIQUE KEY uq_payment_operation_owner (operation_id, owner_id)
);

INSERT INTO payment_operations (operation_id, owner_id)
SELECT operation_id, recorded_by FROM payments;

ALTER TABLE payments
  ADD CONSTRAINT fk_payment_operation
  FOREIGN KEY (operation_id, recorded_by) REFERENCES payment_operations(operation_id, owner_id);
