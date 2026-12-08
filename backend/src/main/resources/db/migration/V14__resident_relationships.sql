-- V14: relationship of each resident to the household head.
-- relationship_head_id anchors the relationship to the head it was recorded against.
-- When the head changes, rows anchored to the previous head surface as NEEDS_REVIEW in
-- the resident_relationships view; nothing is rewritten or guessed from names.
-- Existing residents get UNKNOWN except data already recorded explicitly:
--   * the current head of a household (households.head_resident_id) -> HEAD
--   * household_role = 'TENANT' (V6) -> TENANT

ALTER TABLE residents
  ADD COLUMN relationship_to_head VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN',
  ADD COLUMN relationship_head_id BIGINT NULL,
  ADD COLUMN relationship_updated_at TIMESTAMP(6) NULL,
  ADD COLUMN relationship_updated_by BIGINT NULL,
  ADD CONSTRAINT chk_residents_relationship CHECK (relationship_to_head IN
    ('HEAD', 'SPOUSE', 'CHILD', 'PARENT', 'SIBLING', 'GRANDPARENT', 'GRANDCHILD',
     'TENANT', 'OTHER', 'UNKNOWN')),
  ADD CONSTRAINT chk_residents_relationship_anchor CHECK (
    relationship_to_head IN ('UNKNOWN', 'TENANT') OR relationship_head_id IS NOT NULL),
  ADD CONSTRAINT fk_residents_relationship_head FOREIGN KEY (relationship_head_id) REFERENCES residents(id),
  ADD CONSTRAINT fk_residents_relationship_by FOREIGN KEY (relationship_updated_by) REFERENCES accounts(id);

UPDATE residents r
JOIN households h ON h.id = r.household_id AND h.head_resident_id = r.id
SET r.relationship_to_head = 'HEAD', r.relationship_head_id = r.id;

UPDATE residents r
SET r.relationship_to_head = 'TENANT'
WHERE r.household_role = 'TENANT' AND r.relationship_to_head = 'UNKNOWN';

ALTER TABLE residents ADD INDEX idx_residents_relationship_review (household_id, relationship_to_head);

-- Effective relationship relative to the CURRENT head of the resident's household.
--   HEAD          resident is households.head_resident_id
--   <stored>      stored value anchored to the current head (TENANT needs no anchor)
--   UNKNOWN       never recorded (legacy data, to be completed by ADMIN)
--   NEEDS_REVIEW  recorded against a previous head, or the household has no head
CREATE SQL SECURITY INVOKER VIEW resident_relationships AS
SELECT r.id AS resident_id,
       r.household_id,
       h.apartment_id,
       r.resident_code,
       r.full_name,
       r.household_role,
       r.residency_type,
       r.relationship_to_head AS recorded_relationship,
       r.relationship_head_id,
       h.head_resident_id,
       CASE
         WHEN h.head_resident_id = r.id THEN 'HEAD'
         WHEN r.relationship_to_head = 'UNKNOWN' THEN 'UNKNOWN'
         WHEN r.relationship_to_head = 'TENANT' THEN 'TENANT'
         WHEN h.head_resident_id IS NOT NULL AND r.relationship_head_id = h.head_resident_id
              AND r.relationship_to_head <> 'HEAD' THEN r.relationship_to_head
         ELSE 'NEEDS_REVIEW'
       END AS effective_relationship,
       (h.head_resident_id IS NULL OR NOT (
          h.head_resident_id = r.id
          OR r.relationship_to_head = 'TENANT'
          OR (r.relationship_to_head NOT IN ('UNKNOWN', 'HEAD') AND r.relationship_head_id = h.head_resident_id)
       )) AS needs_review
FROM residents r
JOIN households h ON h.id = r.household_id
WHERE r.deleted_at IS NULL;
