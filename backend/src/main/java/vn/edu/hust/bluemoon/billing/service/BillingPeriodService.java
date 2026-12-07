package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.billing.dto.BillingDtos.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class BillingPeriodService {
    private static final String PERIOD_VIEW = """
        SELECT CAST(p.id AS CHAR) AS id, DATE_FORMAT(p.billing_month, '%Y-%m') AS month,
          p.status, p.revision, p.finalized_at AS closedAt, p.generation_warnings AS warnings,
          CAST(COALESCE((SELECT SUM(c.amount) FROM charges c JOIN fee_types f ON f.id=c.fee_type_id
            WHERE c.period_id=p.id AND f.nature='MANDATORY'),0) AS CHAR) AS total,
          CAST(COALESCE((SELECT SUM(m.amount) FROM payments m JOIN charges c ON c.id=m.charge_id
            JOIN fee_types f ON f.id=c.fee_type_id WHERE c.period_id=p.id AND f.nature='MANDATORY'
              AND NOT EXISTS (SELECT 1 FROM payment_reversals r WHERE r.payment_id=m.id)),0) AS CHAR) AS paid
        FROM billing_periods p
        """;
    private static final String CHARGE_VIEW = """
        SELECT CAST(c.id AS CHAR) AS id, a.code AS apartmentCode, CAST(c.household_id AS CHAR) AS householdId,
          h.label AS householdLabel, c.fee_name_snapshot AS feeName,
          CAST(c.area_snapshot AS CHAR) AS areaM2, CAST(c.quantity_snapshot AS CHAR) AS quantity,
          CAST(c.fee_rate_id AS CHAR) AS priceVersionId, CAST(c.rate_snapshot AS CHAR) AS unitPrice,
          CAST(c.amount AS CHAR) AS amount,
          CAST(COALESCE((SELECT SUM(payment.amount) FROM payments payment
            WHERE payment.charge_id=c.id AND payment.campaign_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM payment_reversals reversal WHERE reversal.payment_id=payment.id)),0) AS CHAR) AS paid
        FROM charges c JOIN apartments a ON a.id=c.apartment_id JOIN households h ON h.id=c.household_id
          JOIN fee_types f ON f.id=c.fee_type_id AND f.nature='MANDATORY'
        """;
    private final JdbcTemplate jdbc;

    public BillingPeriodService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> list(int page, int size) {
        var paging = PageResult.request(page, size);
        var rows = jdbc.queryForList(PERIOD_VIEW + " ORDER BY p.billing_month DESC LIMIT ? OFFSET ?",
            size, paging.getOffset());
        rows.forEach(BillingPeriodService::fillTotals);
        return new PageResult<>(rows, page, size, count("SELECT COUNT(*) FROM billing_periods"));
    }

    public Map<String, Object> detail(long id) {
        return view(id);
    }

    @Transactional
    public Map<String,Object> create(PeriodInput input, long actor) {
        LocalDate first = firstDay(input.month());
        long id;
        try {
            id = insert("INSERT INTO billing_periods(billing_month,status) VALUES (?,'DRAFT')", first);
        } catch (DuplicateKeyException ex) {
            throw conflict("PERIOD_EXISTS", "Tháng này đã có kỳ thu. Hãy mở kỳ để xem hoặc phát sinh bổ sung.");
        }
        generate(id, first);
        audit(actor, "CREATE_PERIOD", "BILLING_PERIOD", id);
        return view(id);
    }

    @Transactional
    public Map<String,Object> regenerate(long id, long revision, long actor) {
        var period = lockDraft(id, revision);
        generate(id, ((java.sql.Date) period.get("billing_month")).toLocalDate());
        jdbc.update("UPDATE billing_periods SET revision=revision+1 WHERE id=?", id);
        audit(actor, "REGENERATE_PERIOD", "BILLING_PERIOD", id);
        return view(id);
    }

    @Transactional
    public Map<String,Object> finalizePeriod(long id, long revision, long actor) {
        lockDraft(id, revision);
        jdbc.update("""
            UPDATE billing_periods SET status='FINALIZED',finalized_by=?,finalized_at=CURRENT_TIMESTAMP(6),
              revision=revision+1 WHERE id=?
            """, actor, id);
        audit(actor, "FINALIZE_PERIOD", "BILLING_PERIOD", id);
        return view(id);
    }

    public PageResult<Map<String,Object>> charges(long id, int page, int size) {
        view(id);
        var paging = PageResult.request(page, size);
        var rows = jdbc.queryForList(CHARGE_VIEW + " WHERE c.period_id=? ORDER BY c.id LIMIT ? OFFSET ?",
            id, size, paging.getOffset());
        for (var row : rows) {
            var amount = new BigDecimal((String) row.get("amount"));
            var paid = new BigDecimal((String) row.get("paid"));
            row.put("balance", amount.subtract(paid).max(BigDecimal.ZERO).toPlainString());
        }
        return new PageResult<>(rows, page, size, count("""
            SELECT COUNT(*) FROM charges c JOIN fee_types f ON f.id=c.fee_type_id
            WHERE c.period_id=? AND f.nature='MANDATORY'
            """, id));
    }

    public Map<String,Object> notice(long id, long householdId) {
        var period = view(id);
        if (!"FINALIZED".equals(period.get("status"))) throw conflict("PERIOD_NOT_FINALIZED", "Chỉ thông báo kỳ đã chốt.");
        var items = jdbc.queryForList(CHARGE_VIEW + " WHERE c.period_id=? AND c.household_id=? ORDER BY c.id", id, householdId);
        if (items.isEmpty()) throw missing("NOTICE_NOT_FOUND", "Hộ này không có khoản thu trong kỳ.");
        var total = items.stream().map(row -> new BigDecimal((String) row.get("amount"))).reduce(BigDecimal.ZERO, BigDecimal::add);
        return Map.of("period", period.get("month"), "items", items, "total", total.toPlainString());
    }

    private void generate(long id, LocalDate month) {
        // Match the lock used by version changes before reading the effective prices.
        jdbc.queryForList("""
            SELECT id FROM fee_types WHERE active=TRUE AND nature='MANDATORY' ORDER BY id FOR UPDATE
            """, Long.class);
        // Housing writers lock the apartment before changing occupancy or resident membership.
        jdbc.queryForList("""
            SELECT id FROM apartments WHERE occupancy_status='OCCUPIED' ORDER BY id FOR UPDATE
            """, Long.class);
        var fees = jdbc.queryForList("""
            SELECT f.id,f.name,f.calculation_type,r.id AS rate_id,r.unit_price FROM fee_types f LEFT JOIN fee_rates r ON r.id=
              (SELECT fr.id FROM fee_rates fr WHERE fr.fee_type_id=f.id AND fr.effective_month<=?
               ORDER BY fr.effective_month DESC LIMIT 1)
            WHERE f.active=TRUE AND f.nature='MANDATORY' ORDER BY f.id
            """, month);
        var warnings = new ArrayList<String>();
        if (fees.isEmpty()) warnings.add("Chưa có loại phí bắt buộc đang áp dụng.");
        var eligibleFees = fees.stream().filter(fee -> usableFee(fee, warnings)).toList();
        var homes = jdbc.queryForList("""
            SELECT a.id,a.area_m2,h.id AS household_id,head.full_name AS head_name
            FROM apartments a JOIN households h ON h.apartment_id=a.id
            LEFT JOIN residents head ON head.id=h.head_resident_id AND head.deleted_at IS NULL
              AND EXISTS (SELECT 1 FROM resident_effective_status hs WHERE hs.resident_id=head.id AND hs.effective_status <> 'DEPARTURE')
            WHERE a.occupancy_status='OCCUPIED' AND h.ended_on IS NULL AND EXISTS(
              SELECT 1 FROM residents r JOIN resident_effective_status s ON s.resident_id=r.id
              WHERE r.household_id=h.id AND r.deleted_at IS NULL AND s.effective_status <> 'DEPARTURE')
            ORDER BY a.id
            """);
        if (homes.isEmpty()) warnings.add("Không có căn đang ở đủ điều kiện phát sinh khoản thu.");
        long unconfirmed = count("SELECT COUNT(*) FROM apartments WHERE occupancy_status IS NULL OR occupancy_status='OCCUPIED'") - homes.size();
        if (unconfirmed > 0) warnings.add("Bỏ qua " + unconfirmed + " căn chưa xác nhận trạng thái hoặc không còn hồ sơ cư trú.");
        var existing = new HashSet<>(jdbc.query("""
            SELECT apartment_id, fee_type_id FROM charges WHERE period_id=?
            """, (row, index) -> new ChargeKey(row.getLong(1), row.getLong(2)), id));
        var batch = new ArrayList<Object[]>();
        for (var home : homes) {
            var area = (BigDecimal) home.get("area_m2");
            for (var fee : eligibleFees) {
                var key = new ChargeKey(((Number) home.get("id")).longValue(), ((Number) fee.get("id")).longValue());
                if (existing.contains(key)) continue;
                var quantity = "FLAT".equals(fee.get("calculation_type")) ? BigDecimal.ONE : area;
                var rate = (BigDecimal) fee.get("unit_price");
                var amount = quantity.multiply(rate).setScale(0, RoundingMode.HALF_UP);
                if (amount.precision() > 18) throw conflict("AMOUNT_TOO_LARGE", "Số tiền vượt giới hạn lưu trữ.");
                batch.add(new Object[]{id, key.apartment(), home.get("household_id"), key.fee(),
                    fee.get("rate_id"), area, quantity, rate, fee.get("name"), amount, home.get("head_name")});
            }
        }
        if (!batch.isEmpty()) {
            jdbc.batchUpdate("""
                INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,fee_rate_id,
                  area_snapshot,quantity_snapshot,rate_snapshot,fee_name_snapshot,amount,head_name_snapshot) VALUES (?,?,?,?,?,?,?,?,?,?,?)
                """, batch);
        }
        jdbc.update("UPDATE billing_periods SET generation_warnings=? WHERE id=?",
            warnings.isEmpty() ? null : String.join("\n", warnings), id);
    }

    private boolean usableFee(Map<String, Object> fee, List<String> warnings) {
        if ("UNCONFIGURED".equals(fee.get("calculation_type"))) {
            warnings.add("Bỏ qua " + fee.get("name") + ": chưa cấu hình công thức tính.");
            return false;
        }
        if (fee.get("rate_id") == null) {
            warnings.add("Bỏ qua " + fee.get("name") + ": chưa có đơn giá hiệu lực cho kỳ.");
            return false;
        }
        return true;
    }

    private record ChargeKey(long apartment, long fee) {}

    private Map<String,Object> lockDraft(long id, long revision) {
        var period = row("SELECT status,revision,billing_month FROM billing_periods WHERE id=? FOR UPDATE",
            id, "PERIOD_NOT_FOUND", "Không tìm thấy kỳ thu.");
        if (!"DRAFT".equals(period.get("status")) || ((Number) period.get("revision")).longValue() != revision) {
            throw conflict("STALE_OR_FINALIZED_PERIOD", "Kỳ đã chốt hoặc bản xem trước đã thay đổi. Hãy tải lại.");
        }
        return period;
    }

    private Map<String,Object> view(long id) {
        var period = row(PERIOD_VIEW + " WHERE p.id=?", id, "PERIOD_NOT_FOUND", "Không tìm thấy kỳ thu.");
        fillTotals(period);
        return period;
    }

    private static void fillTotals(Map<String, Object> period) {
        var total = new BigDecimal((String) period.get("total"));
        var paid = new BigDecimal((String) period.get("paid"));
        period.put("balance", total.subtract(paid).toPlainString());
        period.put("collectionRate", total.signum() == 0 ? "0"
            : paid.movePointRight(2).divide(total, 2, RoundingMode.HALF_UP).toPlainString());
    }

    private Map<String,Object> row(String sql, long id, String code, String message) {
        return jdbc.queryForList(sql, id).stream().findFirst().orElseThrow(() -> missing(code, message));
    }

    private long count(String sql, Object... parameters) {
        return Objects.requireNonNull(jdbc.queryForObject(sql, Long.class, parameters));
    }

    private long insert(String sql, Object... parameters) {
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            for (int index = 0; index < parameters.length; index++) statement.setObject(index + 1, parameters[index]);
            return statement;
        }, key);
        return Objects.requireNonNull(key.getKey()).longValue();
    }

    private void audit(long actor, String action, String type, long id) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,?,?)
            """, actor, action, type, id);
    }

    static LocalDate currentMonth() {
        return YearMonth.now(ZoneId.of("Asia/Ho_Chi_Minh")).atDay(1);
    }

    static LocalDate firstDay(YearMonth month) {
        if (month.getYear() < 1000 || month.getYear() > 9999) {
            throw invalid("INVALID_MONTH", "Tháng phải nằm trong phạm vi ngày lưu trữ.");
        }
        return month.atDay(1);
    }

    private static ApiException invalid(String code, String message) { return new ApiException(HttpStatus.BAD_REQUEST, code, message); }
    private ApiException conflict(String code, String message) { return new ApiException(HttpStatus.CONFLICT, code, message); }
    private ApiException missing(String code, String message) { return new ApiException(HttpStatus.NOT_FOUND, code, message); }
}
