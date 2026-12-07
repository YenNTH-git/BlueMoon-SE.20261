package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.Instant;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hust.bluemoon.billing.dto.PaymentInput;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class MandatoryCollectionService {
    private static final String CHARGES = """
        SELECT c.id,a.code AS apartmentCode,bp.billing_month,c.fee_type_id, COALESCE(c.head_name_snapshot, head.full_name) AS headName,
          c.fee_name_snapshot AS feeName,d.amount,d.paid,d.balance,
          CAST(c.household_id AS CHAR) AS householdId, COALESCE(c.household_label_snapshot,h.label) AS householdLabel,
          c.rate_snapshot AS unitPrice,COALESCE(c.quantity_snapshot,c.area_snapshot) AS quantity
        FROM mandatory_charge_debt d JOIN charges c ON c.id=d.charge_id JOIN apartments a ON a.id=c.apartment_id
        JOIN billing_periods bp ON bp.id=c.period_id JOIN fee_types f ON f.id=c.fee_type_id
        JOIN households h ON h.id=c.household_id
        LEFT JOIN residents head ON head.id=h.head_resident_id AND h.ended_on IS NULL AND head.deleted_at IS NULL
          AND EXISTS (SELECT 1 FROM resident_effective_status s WHERE s.resident_id=head.id AND s.effective_status <> 'DEPARTURE')
        WHERE f.nature='MANDATORY'
        """;
    private static final String RESULT = """
        SELECT id,apartmentCode,DATE_FORMAT(billing_month,'%%Y-%%m') AS month,feeName,amount,paid,headName,unitPrice,quantity,householdId,householdLabel,balance,
          CASE WHEN paid>=amount THEN 'PAID' WHEN paid>0 THEN 'PARTIAL' ELSE 'UNPAID' END AS paymentStatus
        FROM (%s) AS totals
        """;

    public enum PaymentStatus { PAID, PARTIAL, UNPAID }

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;

    public MandatoryCollectionService(JdbcTemplate jdbc, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.transactions = new TransactionTemplate(manager);
    }

    @Transactional(readOnly = true)
    public ChargePage list(String apartmentCode, YearMonth month, Long feeTypeId,
            PaymentStatus paymentStatus, Long householdId, int page, int size) {
        var paging = PageResult.request(page, size);
        var sql = new StringBuilder(CHARGES);
        List<Object> filters = new ArrayList<>();
        if (apartmentCode != null && !apartmentCode.isBlank()) {
            sql.append(" AND LOCATE(?,a.code)>0");
            filters.add(apartmentCode.strip());
        }
        if (month != null) {
            if (month.getYear() < 1000 || month.getYear() > 9999) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MONTH", "Tháng không hợp lệ.");
            }
            sql.append(" AND bp.billing_month=?");
            filters.add(month.atDay(1));
        }
        if (feeTypeId != null) {
            sql.append(" AND c.fee_type_id=?");
            filters.add(feeTypeId);
        }
        if (householdId != null) {
            sql.append(" AND c.household_id=?");
            filters.add(householdId);
        }
        String view = RESULT.formatted(sql);
        if (paymentStatus != null) {
            view = "SELECT * FROM (" + view + ") AS states WHERE paymentStatus=?";
            filters.add(paymentStatus.name());
        }
        var totals = jdbc.queryForMap("""
            SELECT COUNT(*) AS total, CAST(COALESCE(SUM(amount),0) AS CHAR) AS totalAmount,
              CAST(COALESCE(SUM(paid),0) AS CHAR) AS totalPaid,
              CAST(COALESCE(SUM(balance),0) AS CHAR) AS totalBalance
            FROM (%s) AS matches
            """.formatted(view), filters.toArray());
        filters.add(size);
        filters.add(paging.getOffset());
        var items = jdbc.query(view + " ORDER BY month DESC,id LIMIT ? OFFSET ?", this::mapCharge, filters.toArray());
        return new ChargePage(items, page, size, ((Number) totals.get("total")).longValue(),
            new Summary((String) totals.get("totalAmount"), (String) totals.get("totalPaid"), (String) totals.get("totalBalance")));
    }

    public List<FeeOption> feeOptions() {
        return jdbc.query("""
            SELECT f.id,f.name FROM fee_types f WHERE f.nature='MANDATORY'
              AND EXISTS (SELECT 1 FROM charges c WHERE c.fee_type_id=f.id)
            ORDER BY f.name,f.id
            """, (rs, index) -> new FeeOption(rs.getString("id"), rs.getString("name")));
    }

    public Charge detail(long chargeId) {
        return jdbc.query(RESULT.formatted(CHARGES + " AND c.id=?"), this::mapCharge, chargeId)
            .stream().findFirst().orElseThrow(this::missingCharge);
    }

    private Charge mapCharge(java.sql.ResultSet rs, int index) throws java.sql.SQLException {
        return new Charge(rs.getString("id"), rs.getString("apartmentCode"), rs.getString("month"),
            rs.getString("feeName"), rs.getString("amount"), rs.getString("paid"), rs.getString("balance"),
            PaymentStatus.valueOf(rs.getString("paymentStatus")), rs.getString("headName"),
            rs.getBigDecimal("unitPrice").stripTrailingZeros().toPlainString(),
            rs.getBigDecimal("quantity").stripTrailingZeros().toPlainString(),
            rs.getString("householdId"), rs.getString("householdLabel"));
    }

    @Transactional(readOnly = true)
    public PageResult<History> history(long chargeId, int page, int size) {
        var paging = PageResult.request(page, size);
        detail(chargeId);
        var items = jdbc.query("""
            SELECT p.id,p.receipt_code,p.amount,p.received_at,p.payer_name,p.method,
              COALESCE(p.collector_snapshot,a.display_name) AS operator,
              EXISTS(SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id) AS reversed
            FROM payments p JOIN accounts a ON a.id=p.recorded_by
            WHERE p.charge_id=? ORDER BY p.received_at DESC,p.id DESC LIMIT ? OFFSET ?
            """, (rs, index) -> new History(rs.getString("id"), rs.getString("receipt_code"),
                rs.getString("amount"), rs.getTimestamp("received_at").toInstant(),
                rs.getString("operator"), rs.getBoolean("reversed"), rs.getString("payer_name"),
                rs.getString("method")), chargeId, size, paging.getOffset());
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE charge_id=?", Long.class, chargeId);
        return new PageResult<>(items, page, size, Objects.requireNonNull(total));
    }

    public Receipt collect(long chargeId, PaymentInput input, UUID key, long actor) {
        String operation = key.toString();
        String fingerprint = input.fingerprint("mandatory:" + chargeId);
        try {
            return transactions.execute(transaction -> {
                var target = jdbc.queryForList("""
                    SELECT c.apartment_id,a.code,c.fee_name_snapshot
                    FROM charges c JOIN apartments a ON a.id=c.apartment_id JOIN fee_types f ON f.id=c.fee_type_id
                    WHERE c.id=? AND f.nature='MANDATORY' FOR UPDATE OF c
                    """, chargeId).stream().findFirst().orElseThrow(this::missingCharge);
                String collector = activeCashier(actor);
                var replay = receipt(operation, fingerprint, actor);
                if (replay != null) return replay;
                var balance = jdbc.queryForObject("""
                    SELECT balance FROM mandatory_charge_debt WHERE charge_id=?
                    """, BigDecimal.class, chargeId);
                if (balance.compareTo(input.amount()) < 0) {
                    throw conflict("AMOUNT_EXCEEDS_BALANCE", "Số tiền thu vượt số tiền còn phải thu.");
                }
                jdbc.update("""
                    INSERT INTO payments(receipt_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint,
                        apartment_id,payer_name,method,note,content_snapshot,apartment_code_snapshot,collector_snapshot)
                    VALUES (?,?,?,CURRENT_TIMESTAMP(6),?,?,?,?,?,?,?,?,?,?)
                    """, "BM-" + operation, chargeId, input.amount(), actor, operation, fingerprint,
                    target.get("apartment_id"), input.payerName(), input.method().name(), input.note(),
                    target.get("fee_name_snapshot"), target.get("code"), collector);
                var stored = Objects.requireNonNull(receipt(operation, fingerprint, actor));
                jdbc.update("""
                    INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
                    VALUES (?,CURRENT_TIMESTAMP(6),'RECORD_PAYMENT','PAYMENT',?)
                    """, actor, Long.parseLong(stored.payment().id()));
                return new Receipt(stored.payment(), true);
            });
        } catch (DuplicateKeyException collision) {
            var replay = receipt(operation, fingerprint, actor);
            if (replay != null) return replay;
            throw collision;
        }
    }

    private Receipt receipt(String operation, String fingerprint, long actor) {
        return jdbc.query("""
            SELECT id,receipt_code,charge_id,amount,recorded_by,request_fingerprint
            FROM payments WHERE operation_id=?
            """, (rs, index) -> {
                if (rs.getLong("recorded_by") != actor || !fingerprint.equals(rs.getString("request_fingerprint"))) {
                    throw conflict("OPERATION_CONFLICT", "Mã thao tác đã dùng cho yêu cầu khác.");
                }
                return new Receipt(new Payment(rs.getString("id"), rs.getString("receipt_code"),
                    rs.getString("charge_id"), rs.getString("amount"), operation), false);
            }, operation).stream().findFirst().orElse(null);
    }

    private String activeCashier(long actor) {
        return jdbc.queryForList("""
            SELECT display_name FROM accounts WHERE id=? AND role='CASHIER' AND status='ACTIVE' FOR SHARE
            """, String.class, actor).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.FORBIDDEN, "CASHIER_REQUIRED", "Chỉ thủ quỹ đang hoạt động được ghi thu."));
    }

    private ApiException missingCharge() {
        return new ApiException(HttpStatus.NOT_FOUND, "CHARGE_NOT_FOUND", "Không tìm thấy khoản phải thu.");
    }

    private ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }

    public record ChargePage(List<Charge> items, int page, int size, long total, Summary summary) {}
    public record Summary(String amount, String paid, String balance) {}
    public record FeeOption(String id, String name) {}
    public record Charge(String id, String apartmentCode, String month, String feeName, String amount, String paid,
            String balance, PaymentStatus paymentStatus, String headName, String unitPrice, String quantity,
            String householdId, String householdLabel) {}
    public record History(String id, String receiptCode, String amount, Instant receivedAt, String operator,
            boolean reversed, String payerName, String method) {}
    public record Payment(String id, String receiptCode, String chargeId, String amount, String operationId) {}
    public record Receipt(Payment payment, boolean created) {}
}
