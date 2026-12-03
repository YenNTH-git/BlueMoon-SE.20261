package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.YearMonth;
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
          p.due_on AS dueOn, p.status, p.revision,
          CAST(COALESCE((SELECT SUM(c.amount) FROM charges c JOIN fee_types f ON f.id=c.fee_type_id WHERE c.period_id=p.id AND f.nature='MANDATORY'),0) AS CHAR) AS total
        FROM billing_periods p
        """;
    private static final String CHARGE_VIEW = """
        SELECT CAST(c.id AS CHAR) AS id, a.code AS apartmentCode, CAST(c.household_id AS CHAR) AS householdId,
          h.label AS householdLabel, c.fee_name_snapshot AS feeName,
          CAST(c.area_snapshot AS CHAR) AS areaM2, CAST(c.rate_snapshot AS CHAR) AS unitPrice,
          CAST(c.amount AS CHAR) AS amount,
          CAST(COALESCE((SELECT SUM(payment.amount) FROM payments payment
            WHERE payment.charge_id=c.id AND payment.campaign_id IS NULL
              AND NOT EXISTS (SELECT 1 FROM payment_reversals reversal WHERE reversal.payment_id=payment.id)),0) AS CHAR) AS paid
        FROM charges c JOIN apartments a ON a.id=c.apartment_id JOIN households h ON h.id=c.household_id
          JOIN fee_types f ON f.id=c.fee_type_id AND f.nature='MANDATORY'
        """;
    private final JdbcTemplate jdbc;

    public BillingPeriodService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public PageResult<Map<String, Object>> rates(long typeId, int page, int size) {
        requireFeeType(typeId, false);
        var paging = PageResult.request(page, size);
        var rows = jdbc.queryForList("""
            SELECT CAST(id AS CHAR) AS id, DATE_FORMAT(effective_month, '%Y-%m') AS effectiveMonth,
              CAST(unit_price AS CHAR) AS unitPrice, CAST(created_by AS CHAR) AS createdBy
            FROM fee_rates WHERE fee_type_id=? ORDER BY effective_month DESC LIMIT ? OFFSET ?
            """, typeId, size, paging.getOffset());
        return new PageResult<>(rows, page, size, count("SELECT COUNT(*) FROM fee_rates WHERE fee_type_id=?", typeId));
    }

    @Transactional
    public Map<String, Object> addRate(long typeId, RateInput input, long actor) {
        var fee = requireFeeType(typeId, true);
        if (!"MANDATORY".equals(fee.get("nature")) || !Boolean.TRUE.equals(fee.get("active"))) {
            throw invalid("RATE_NOT_APPLICABLE", "Chỉ lập đơn giá cho loại phí bắt buộc đang áp dụng.");
        }
        long id;
        try {
            id = insert("""
                INSERT INTO fee_rates (fee_type_id,effective_month,unit_price,created_by) VALUES (?,?,?,?)
                """, typeId, firstDay(input.effectiveMonth()), input.unitPrice(), actor);
        } catch (DuplicateKeyException ex) {
            throw conflict("DUPLICATE_RATE", "Loại phí đã có đơn giá cho tháng hiệu lực này.");
        }
        audit(actor, "CREATE_RATE", "FEE_RATE", id);
        return Map.of("id", Long.toString(id), "effectiveMonth", input.effectiveMonth().toString(),
            "unitPrice", input.unitPrice().toPlainString(), "createdBy", Long.toString(actor));
    }

    public PageResult<Map<String,Object>> list(int page, int size) {
        var paging = PageResult.request(page, size);
        return new PageResult<>(jdbc.queryForList(PERIOD_VIEW + " ORDER BY p.billing_month DESC LIMIT ? OFFSET ?",
            size, paging.getOffset()), page, size, count("SELECT COUNT(*) FROM billing_periods"));
    }

    @Transactional
    public Map<String,Object> create(PeriodInput input, long actor) {
        LocalDate first = firstDay(input.month());
        if (input.dueOn().isBefore(first)) throw invalid("INVALID_DUE_DATE", "Hạn nộp phải từ đầu tháng của kỳ thu.");
        long id;
        try {
            id = insert("INSERT INTO billing_periods(billing_month,status,due_on) VALUES (?,'DRAFT',?)", first, input.dueOn());
        } catch (DuplicateKeyException ex) {
            throw conflict("PERIOD_EXISTS", "Tháng này đã có kỳ thu.");
        }
        generate(id, first);
        audit(actor, "CREATE_PERIOD", "BILLING_PERIOD", id);
        return view(id);
    }

    @Transactional
    public Map<String,Object> regenerate(long id, long revision, long actor) {
        var period = lockDraft(id, revision);
        jdbc.update("DELETE FROM charges WHERE period_id=?", id);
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
        return Map.of("period", period.get("month"), "dueOn", period.get("dueOn"), "items", items, "total", total.toPlainString());
    }

    private void generate(long id, LocalDate month) {
        var fees = jdbc.queryForList("""
            SELECT f.id,f.name,r.id AS rate_id,r.unit_price FROM fee_types f LEFT JOIN fee_rates r ON r.id=
              (SELECT fr.id FROM fee_rates fr WHERE fr.fee_type_id=f.id AND fr.effective_month<=?
               ORDER BY fr.effective_month DESC LIMIT 1)
            WHERE f.active=TRUE AND f.nature='MANDATORY' ORDER BY f.id
            """, month);
        if (fees.isEmpty()) throw conflict("NO_MANDATORY_FEES", "Chưa có loại phí bắt buộc đang áp dụng.");
        for (var fee : fees) {
            if (fee.get("rate_id") == null) throw conflict("MISSING_RATE", "Thiếu đơn giá hiệu lực cho " + fee.get("name") + ".");
        }
        var homes = jdbc.queryForList("""
            SELECT a.id,a.area_m2,h.id AS household_id FROM apartments a JOIN households h ON h.apartment_id=a.id
            WHERE a.active=TRUE AND h.started_on<=? AND (h.ended_on IS NULL OR h.ended_on>?) ORDER BY a.id
            """, month, month);
        if (homes.isEmpty()) throw conflict("NO_ELIGIBLE_HOUSEHOLDS", "Không có hộ đủ điều kiện lập kỳ.");
        var ids = new HashSet<>();
        var batch = new ArrayList<Object[]>();
        for (var home : homes) {
            if (!ids.add(home.get("id"))) throw conflict("OVERLAPPING_HOUSEHOLDS", "Có căn hộ trùng hiệu lực của hộ.");
            var area = (BigDecimal) home.get("area_m2");
            for (var fee : fees) {
                var rate = (BigDecimal) fee.get("unit_price");
                var amount = area.multiply(rate).setScale(0, RoundingMode.HALF_UP);
                if (amount.precision() > 18) throw conflict("AMOUNT_TOO_LARGE", "Số tiền vượt giới hạn lưu trữ.");
                batch.add(new Object[]{id, home.get("id"), home.get("household_id"), fee.get("id"),
                    fee.get("rate_id"), area, rate, fee.get("name"), amount});
            }
        }
        jdbc.batchUpdate("""
            INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,fee_rate_id,
              area_snapshot,rate_snapshot,fee_name_snapshot,amount) VALUES (?,?,?,?,?,?,?,?,?)
            """, batch);
    }

    private Map<String,Object> lockDraft(long id, long revision) {
        var period = row("SELECT status,revision,billing_month FROM billing_periods WHERE id=? FOR UPDATE",
            id, "PERIOD_NOT_FOUND", "Không tìm thấy kỳ thu.");
        if (!"DRAFT".equals(period.get("status")) || ((Number) period.get("revision")).longValue() != revision) {
            throw conflict("STALE_OR_FINALIZED_PERIOD", "Kỳ đã chốt hoặc bản xem trước đã thay đổi. Hãy tải lại.");
        }
        return period;
    }

    private Map<String,Object> view(long id) {
        return row(PERIOD_VIEW + " WHERE p.id=?", id, "PERIOD_NOT_FOUND", "Không tìm thấy kỳ thu.");
    }

    private Map<String,Object> requireFeeType(long id, boolean lock) {
        return row("SELECT nature,active FROM fee_types WHERE id=?" + (lock ? " FOR UPDATE" : ""),
            id, "FEE_TYPE_NOT_FOUND", "Không tìm thấy loại phí.");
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

    private LocalDate firstDay(YearMonth month) {
        if (month.getYear() < 1000 || month.getYear() > 9999) {
            throw invalid("INVALID_MONTH", "Tháng phải nằm trong phạm vi ngày lưu trữ.");
        }
        return month.atDay(1);
    }

    private ApiException invalid(String code, String message) { return new ApiException(HttpStatus.BAD_REQUEST, code, message); }
    private ApiException conflict(String code, String message) { return new ApiException(HttpStatus.CONFLICT, code, message); }
    private ApiException missing(String code, String message) { return new ApiException(HttpStatus.NOT_FOUND, code, message); }
}
