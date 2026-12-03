package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.*;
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
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class MandatoryCollectionService {
    private static final String EFFECTIVE_PAID = """
        SELECT COALESCE(SUM(p.amount),0) FROM payments p
        WHERE p.charge_id=c.id AND NOT EXISTS
          (SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id)
        """;
    private static final String CHARGES = """
        SELECT c.id,a.code AS apartmentCode,bp.billing_month,c.fee_type_id,
          c.fee_name_snapshot AS feeName,c.amount, (%s) AS paid
        FROM charges c JOIN apartments a ON a.id=c.apartment_id
        JOIN billing_periods bp ON bp.id=c.period_id JOIN fee_types f ON f.id=c.fee_type_id
        WHERE bp.status='FINALIZED' AND f.nature='MANDATORY'
        """.formatted(EFFECTIVE_PAID);
    private static final String RESULT = """
        SELECT id,apartmentCode,DATE_FORMAT(billing_month,'%%Y-%%m') AS month,feeName,amount,paid,
          GREATEST(amount-paid,0) AS balance,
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
            PaymentStatus paymentStatus, int page, int size) {
        var paging = PageResult.request(page, size);
        var sql = new StringBuilder(CHARGES);
        List<Object> filters = new ArrayList<>();
        if (apartmentCode != null && !apartmentCode.isBlank()) {
            sql.append(" AND a.code=?");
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
        var items = jdbc.query(view + " ORDER BY month DESC,id LIMIT ? OFFSET ?", (rs, index) ->
            new Charge(rs.getString("id"), rs.getString("apartmentCode"), rs.getString("month"),
                rs.getString("feeName"), rs.getString("amount"), rs.getString("paid"),
                rs.getString("balance"), PaymentStatus.valueOf(rs.getString("paymentStatus"))), filters.toArray());
        return new ChargePage(items, page, size, ((Number) totals.get("total")).longValue(),
            new Summary((String) totals.get("totalAmount"), (String) totals.get("totalPaid"), (String) totals.get("totalBalance")));
    }

    @Transactional(readOnly = true)
    public PageResult<History> history(long chargeId, int page, int size) {
        var paging = PageResult.request(page, size);
        if (jdbc.queryForList(CHARGES + " AND c.id=?", chargeId).isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "CHARGE_NOT_FOUND", "Không tìm thấy khoản phí đã chốt.");
        }
        var items = jdbc.query("""
            SELECT p.id,p.receipt_code,p.amount,p.received_at,a.display_name,
              EXISTS(SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id) AS reversed
            FROM payments p JOIN accounts a ON a.id=p.recorded_by
            WHERE p.charge_id=? ORDER BY p.received_at DESC,p.id DESC LIMIT ? OFFSET ?
            """, (rs, index) -> new History(rs.getString("id"), rs.getString("receipt_code"),
                rs.getString("amount"), rs.getTimestamp("received_at").toInstant(),
                rs.getString("display_name"), rs.getBoolean("reversed")), chargeId, size, paging.getOffset());
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE charge_id=?", Long.class, chargeId);
        return new PageResult<>(items, page, size, Objects.requireNonNull(total));
    }

    public Receipt collect(long chargeId, BigDecimal amount, UUID key, long actor) {
        String operation = key.toString();
        String fingerprint = fingerprint(chargeId, amount);
        try {
            return transactions.execute(transaction -> {
                if (jdbc.queryForList("SELECT id FROM charges WHERE id=? FOR UPDATE", Long.class, chargeId).isEmpty()) {
                    throw new ApiException(HttpStatus.NOT_FOUND, "CHARGE_NOT_FOUND", "Không tìm thấy khoản phải thu.");
                }
                var replay = receipt(operation, fingerprint, actor);
                if (replay != null) return replay;
                var balance = jdbc.queryForList("""
                    SELECT c.amount - (%s)
                    FROM charges c JOIN billing_periods bp ON bp.id=c.period_id
                      JOIN fee_types f ON f.id=c.fee_type_id
                    WHERE c.id=? AND bp.status='FINALIZED' AND f.nature='MANDATORY'
                    """.formatted(EFFECTIVE_PAID), BigDecimal.class, chargeId);
                if (balance.isEmpty()) {
                    throw conflict("CHARGE_NOT_COLLECTIBLE", "Chỉ ghi thu khoản bắt buộc thuộc kỳ đã chốt.");
                }
                if (balance.get(0).compareTo(amount) < 0) {
                    throw conflict("AMOUNT_EXCEEDS_BALANCE", "Số tiền thu vượt số tiền còn phải thu.");
                }
                jdbc.update("""
                    INSERT INTO payments(receipt_code,charge_id,amount,received_at,recorded_by,operation_id,request_fingerprint)
                    VALUES (?,?,?,CURRENT_TIMESTAMP(6),?,?,?)
                    """, "BM-" + operation, chargeId, amount, actor, operation, fingerprint);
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

    private String fingerprint(long id, BigDecimal amount) {
        var input = "mandatory:" + id + ":" + amount.toBigIntegerExact();
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }

    public record ChargePage(List<Charge> items, int page, int size, long total, Summary summary) {}
    public record Summary(String amount, String paid, String balance) {}
    public record Charge(String id, String apartmentCode, String month, String feeName, String amount, String paid,
            String balance, PaymentStatus paymentStatus) {}
    public record History(String id, String receiptCode, String amount, Instant receivedAt, String operator, boolean reversed) {}
    public record Payment(String id, String receiptCode, String chargeId, String amount, String operationId) {}
    public record Receipt(Payment payment, boolean created) {}
}
