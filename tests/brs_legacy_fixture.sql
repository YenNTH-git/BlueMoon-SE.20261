-- Run once on a disposable database at V5 with a bootstrapped BRS test ADMIN.
SET @operator_id = (SELECT id FROM accounts WHERE login = 'brs_admin');
INSERT INTO apartments (code, floor, area_m2, active) VALUES ('LEGACY-1203',12,82,TRUE);
SET @apartment_id = LAST_INSERT_ID();
INSERT INTO apartments (code, floor, area_m2, active) VALUES ('LEGACY-1204',12,75,TRUE);
INSERT INTO households (apartment_id, label, started_on) VALUES (@apartment_id,'Hộ kiểm thử V5','2026-01-01');
SET @household_id = LAST_INSERT_ID();
INSERT INTO residents (household_id, full_name, current_status) VALUES (@household_id,'Chủ hộ kiểm thử V5','RECORDED');
UPDATE households SET head_resident_id=LAST_INSERT_ID() WHERE id=@household_id;
INSERT INTO fee_types (code, name, nature) VALUES ('LEGACY-MF','Phí kiểm thử V5','MANDATORY');
SET @fee_id = LAST_INSERT_ID();
INSERT INTO fee_rates (fee_type_id,effective_month,unit_price,created_by) VALUES (@fee_id,'2026-12-01',7500,@operator_id);
SET @rate_id = LAST_INSERT_ID();
INSERT INTO billing_periods (billing_month,status,due_on,finalized_at,finalized_by)
VALUES ('2026-12-01','FINALIZED','2026-12-20',CURRENT_TIMESTAMP(6),@operator_id);
SET @period_id = LAST_INSERT_ID();
INSERT INTO charges (period_id,apartment_id,household_id,fee_type_id,fee_rate_id,area_snapshot,rate_snapshot,fee_name_snapshot,amount)
VALUES (@period_id,@apartment_id,@household_id,@fee_id,@rate_id,82,7500,'Phí kiểm thử V5',615000);
SET @charge_id = LAST_INSERT_ID();
INSERT INTO payments (receipt_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
VALUES ('LEGACY-TXN',@charge_id,200000,CURRENT_TIMESTAMP(6),@operator_id,UUID(),SHA2('legacy-fixture',256));
INSERT INTO fee_types (code, name, nature) VALUES ('LEGACY-GIFT','Quỹ kiểm thử V5','VOLUNTARY');
SET @gift_id = LAST_INSERT_ID();
INSERT INTO campaigns (fee_type_id,title,start_on,end_on,status) VALUES (@gift_id,'Quỹ kiểm thử V5','2026-01-01',NULL,'OPEN');
SET @campaign_id = LAST_INSERT_ID();
INSERT INTO payments (receipt_code,campaign_id,contribution_household_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
VALUES ('LEGACY-GIFT-TXN',@campaign_id,@household_id,50000,CURRENT_TIMESTAMP(6),@operator_id,UUID(),SHA2('legacy-gift-fixture',256));
