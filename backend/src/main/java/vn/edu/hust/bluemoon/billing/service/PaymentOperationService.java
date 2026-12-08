package vn.edu.hust.bluemoon.billing.service;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class PaymentOperationService {
    private static final String RESULT = """
        SELECT p.id,p.receipt_code,p.short_code,p.amount,o.closed_at,
          EXISTS(SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id) AS reversed
        FROM payment_operations o LEFT JOIN payments p ON p.operation_id=o.operation_id
        WHERE o.operation_id=? AND o.owner_id=?
        """;

    private final JdbcTemplate jdbc;

    public PaymentOperationService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String lockForPayment(String key, long actor) {
        String collector = activeCashier(actor);
        Slot slot = lock(key, actor, false);
        if (slot.closed()) {
            throw new ApiException(HttpStatus.CONFLICT, "OPERATION_CLOSED", "Đã kết thúc mã thao tác chưa ghi nhận.");
        }
        return collector;
    }

    public static void requireSessionAccount(String expected, long current) {
        if (expected != null && !expected.equals(Long.toString(current))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "PAYMENT_SESSION_CHANGED", "Phiên đã đổi tài khoản. Đăng nhập bằng tài khoản đã gửi.");
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void discardUnrecorded(String key) {
        jdbc.update("DELETE FROM payment_operations WHERE operation_id=? AND closed_at IS NULL", key);
    }

    @Transactional(readOnly = true)
    public Result lookup(UUID key, long actor) {
        return result(key.toString(), actor);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Result close(UUID key, long actor) {
        activeCashier(actor);
        String operation = key.toString();
        Slot slot = lock(operation, actor, true);
        if (slot.closed() || hasPayment(operation, actor)) return result(operation, actor);
        jdbc.update("UPDATE payment_operations SET closed_at=CURRENT_TIMESTAMP(6) WHERE operation_id=?", operation);
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id,metadata)
            VALUES (?,CURRENT_TIMESTAMP(6),'CLOSE_PENDING_PAYMENT','ACCOUNT',?,JSON_OBJECT('operationId',?))
            """, actor, actor, operation);
        return result(operation, actor);
    }

    private Slot lock(String key, long actor, boolean hideForeign) {
        jdbc.update("""
            INSERT INTO payment_operations(operation_id,owner_id) VALUES (?,?)
            ON DUPLICATE KEY UPDATE operation_id=operation_id
            """, key, actor);
        var slot = jdbc.queryForObject("""
            SELECT owner_id,closed_at IS NOT NULL FROM payment_operations WHERE operation_id=? FOR UPDATE
            """, (rs, index) -> new Slot(rs.getLong(1), rs.getBoolean(2)), key);
        if (slot.actor() != actor) {
            if (hideForeign) throw notFound();
            throw new ApiException(HttpStatus.CONFLICT, "OPERATION_CONFLICT", "Mã thao tác đã dùng cho yêu cầu khác.");
        }
        return slot;
    }

    private boolean hasPayment(String key, long actor) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
            "SELECT EXISTS(SELECT 1 FROM payments WHERE operation_id=? AND recorded_by=?)", Boolean.class, key, actor));
    }

    private Result result(String key, long actor) {
        return jdbc.query(RESULT, (rs, index) -> {
            String id = rs.getString("id");
            if (id != null) return new Result("COMMITTED", id, rs.getString("receipt_code"), rs.getString("short_code"), rs.getString("amount"), rs.getBoolean("reversed"));
            if (rs.getTimestamp("closed_at") != null) return new Result("CLOSED", null, null, null, null, false);
            throw notFound();
        }, key, actor).stream().findFirst().orElseThrow(PaymentOperationService::notFound);
    }

    private String activeCashier(long actor) {
        return jdbc.queryForList("""
            SELECT display_name FROM accounts WHERE id=? AND role='CASHIER' AND status='ACTIVE' FOR SHARE
            """, String.class, actor).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.FORBIDDEN, "CASHIER_REQUIRED", "Chỉ thủ quỹ đang hoạt động được ghi thu."));
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "OPERATION_NOT_FOUND", "Chưa tìm thấy kết quả của mã thao tác.");
    }

    private record Slot(long actor, boolean closed) {}
    public record Result(String status, String id, String receiptCode, String shortCode, String amount, boolean reversed) {}
}
