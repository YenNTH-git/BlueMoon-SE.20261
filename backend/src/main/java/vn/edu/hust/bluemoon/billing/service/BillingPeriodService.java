package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.Instant;
import vn.edu.hust.bluemoon.common.dto.CsvDocument;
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
          CAST(COALESCE(SUM(d.amount),0) AS CHAR) AS total,
          CAST(COALESCE(SUM(d.paid),0) AS CHAR) AS paid,
          CAST(COALESCE(SUM(d.balance),0) AS CHAR) AS balance,
          COUNT(d.charge_id) AS chargeCount,
          (SELECT COUNT(*) FROM billing_generation_issues i WHERE i.period_id=p.id) AS issueCount,
          EXISTS(SELECT 1 FROM billing_generation_issues i
            WHERE i.period_id=p.id AND i.requires_confirmation) AS requiresConfirmation
        FROM billing_periods p LEFT JOIN mandatory_charge_debt d ON d.period_id=p.id
        """;
    private static final String CHARGE_VIEW = """
        SELECT CAST(c.id AS CHAR) AS id, a.code AS apartmentCode, CAST(c.household_id AS CHAR) AS householdId,
          COALESCE(c.household_label_snapshot,h.label) AS householdLabel, c.head_name_snapshot AS headName,
          c.fee_name_snapshot AS feeName, c.fee_unit_snapshot AS unit,
          CAST(c.area_snapshot AS CHAR) AS areaM2, CAST(c.quantity_snapshot AS CHAR) AS quantity,
          CAST(c.fee_rate_id AS CHAR) AS priceVersionId, CAST(c.rate_snapshot AS CHAR) AS unitPrice,
          CAST(d.amount AS CHAR) AS amount, CAST(d.paid AS CHAR) AS paid, CAST(d.balance AS CHAR) AS balance
        FROM mandatory_charge_debt d JOIN charges c ON c.id=d.charge_id
        JOIN apartments a ON a.id=c.apartment_id JOIN households h ON h.id=c.household_id
        """;
    private static final String HOUSEHOLD_NOTICES = """
        SELECT CAST(c.household_id AS CHAR) AS id, a.code AS apartmentCode,
          COALESCE(MAX(c.household_label_snapshot),h.label) AS householdLabel,
          CASE WHEN COUNT(DISTINCT c.head_name_snapshot)=1 THEN MAX(c.head_name_snapshot) END AS headName,
          CAST(SUM(d.amount) AS CHAR) AS total, CAST(SUM(d.paid) AS CHAR) AS paid,
          CAST(SUM(d.balance) AS CHAR) AS balance
        FROM mandatory_charge_debt d JOIN charges c ON c.id=d.charge_id
        JOIN apartments a ON a.id=c.apartment_id JOIN households h ON h.id=c.household_id
        WHERE c.period_id=?
        """;
    private static final String NOTICE_GROUP = " GROUP BY c.household_id,a.code,h.label ORDER BY a.code,c.household_id";
    private final JdbcTemplate jdbc;

    public BillingPeriodService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> list(YearMonth month, int page, int size) {
        var paging = PageResult.request(page, size);
        String filter = month == null ? "" : " WHERE p.billing_month=?";
        Object[] args = month == null ? new Object[]{size, paging.getOffset()}
            : new Object[]{firstDay(month), size, paging.getOffset()};
        var rows = jdbc.queryForList(PERIOD_VIEW + filter + " GROUP BY p.id ORDER BY p.billing_month DESC LIMIT ? OFFSET ?", args);
        rows.forEach(BillingPeriodService::fillTotals);
        return new PageResult<>(rows, page, size, month == null ? count("SELECT COUNT(*) FROM billing_periods")
            : count("SELECT COUNT(*) FROM billing_periods p" + filter, firstDay(month)));
    }

    public Map<String, Object> detail(long id) {
        return view(id);
    }

    @Transactional
    public Map<String,Object> create(PeriodInput input, long actor) {
        LocalDate first = firstDay(input.month());
        requireCurrentOrFuture(first);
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
    public Map<String,Object> finalizePeriod(long id, long revision, boolean acceptWarnings, long actor) {
        lockDraft(id, revision);
        var period = view(id);
        if (((Number) period.get("chargeCount")).longValue() == 0) {
            throw conflict("EMPTY_PERIOD", "Kỳ chưa có khoản phải thu. Kiểm tra danh sách bị bỏ qua trước khi chốt.");
        }
        if (Boolean.TRUE.equals(period.get("requiresConfirmation")) && !acceptWarnings) {
            throw conflict("GENERATION_WARNINGS_UNCONFIRMED", "Cần xác nhận đã rà soát các cảnh báo phát sinh trước khi chốt.");
        }
        jdbc.update("""
            UPDATE billing_periods SET status='FINALIZED',finalized_by=?,finalized_at=CURRENT_TIMESTAMP(6),
              revision=revision+1 WHERE id=?
            """, actor, id);
        audit(actor, acceptWarnings ? "FINALIZE_PERIOD_WITH_WARNINGS" : "FINALIZE_PERIOD", "BILLING_PERIOD", id);
        return view(id);
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> charges(long id, String apartmentCode, int page, int size) {
        view(id);
        var paging = PageResult.request(page, size);
        String search = apartmentCode == null ? "" : apartmentCode.strip();
        String filter = " WHERE c.period_id=? AND LOCATE(?,a.code)>0";
        var rows = jdbc.queryForList(CHARGE_VIEW + filter + " ORDER BY a.code,c.id LIMIT ? OFFSET ?",
            id, search, size, paging.getOffset());
        long total = count("""
            SELECT COUNT(*) FROM mandatory_charge_debt d JOIN apartments a ON a.id=d.apartment_id
            WHERE d.period_id=? AND LOCATE(?,a.code)>0
            """, id, search);
        return new PageResult<>(rows, page, size, total);
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> issues(long id, int page, int size) {
        view(id);
        var paging = PageResult.request(page, size);
        var rows = jdbc.queryForList("""
            SELECT CAST(id AS CHAR) AS id,apartment_code AS apartmentCode,fee_name AS feeName,
              issue_code AS code,message,requires_confirmation AS requiresConfirmation
            FROM billing_generation_issues WHERE period_id=? ORDER BY requires_confirmation DESC,id LIMIT ? OFFSET ?
            """, id, size, paging.getOffset());
        return new PageResult<>(rows, page, size, count("SELECT COUNT(*) FROM billing_generation_issues WHERE period_id=?", id));
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> notices(long id, String apartmentCode, int page, int size) {
        view(id);
        var paging = PageResult.request(page, size);
        String query = apartmentCode == null ? "" : apartmentCode.strip();
        String search = " AND LOCATE(?,a.code)>0";
        var items = jdbc.queryForList(HOUSEHOLD_NOTICES + search + NOTICE_GROUP + " LIMIT ? OFFSET ?",
            id, query, size, paging.getOffset());
        long total = count("""
            SELECT COUNT(DISTINCT d.household_id) FROM mandatory_charge_debt d
            JOIN apartments a ON a.id=d.apartment_id WHERE d.period_id=?
            """ + search, id, query);
        return new PageResult<>(items, page, size, total);
    }

    @Transactional(readOnly = true)
    public Map<String,Object> notice(long id, long householdId, boolean preview) {
        var period = view(id);
        boolean isDraft = !"FINALIZED".equals(period.get("status"));
        if (isDraft && !preview) throw conflict("PERIOD_NOT_FINALIZED", "Chỉ phát hành thông báo của kỳ đã chốt.");
        var header = jdbc.queryForList(HOUSEHOLD_NOTICES + " AND c.household_id=?" + NOTICE_GROUP, id, householdId)
            .stream().findFirst().orElseThrow(() -> missing("NOTICE_NOT_FOUND", "Hộ này không có khoản thu trong kỳ."));
        var notice = new LinkedHashMap<>(header);
        notice.put("period", period.get("month"));
        notice.put("generatedAt", Instant.now());
        notice.put("preview", isDraft);
        notice.put("items", jdbc.queryForList(CHARGE_VIEW + " WHERE c.period_id=? AND c.household_id=? ORDER BY c.id", id, householdId));
        return notice;
    }

    @Transactional(readOnly = true)
    public CsvDocument exportNotices(long id, String apartmentCode) {
        var period = view(id);
        if (!"FINALIZED".equals(period.get("status"))) {
            throw conflict("PERIOD_NOT_FINALIZED", "Chỉ xuất danh sách thông báo của kỳ đã chốt.");
        }
        var csv = new CsvDocument();
        var generatedAt = Instant.now().atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toOffsetDateTime();
        csv.row("Kỳ thu", "Mã căn", "Mã hộ", "Tên hộ", "Chủ hộ", "Phải thu gốc", "Đã thanh toán", "Còn phải nộp", "Thời điểm lập");
        jdbc.query(HOUSEHOLD_NOTICES + " AND LOCATE(?,a.code)>0" + NOTICE_GROUP, rs -> {
            csv.row(period.get("month"), rs.getString("apartmentCode"), rs.getString("id"), rs.getString("householdLabel"),
                rs.getString("headName"), rs.getBigDecimal("total"), rs.getBigDecimal("paid"), rs.getBigDecimal("balance"), generatedAt);
        }, id, apartmentCode == null ? "" : apartmentCode.strip());
        return csv;
    }

    private void generate(long id, LocalDate month) {
        requireCurrentOrFuture(month);
        // Serialize with rate and residency writers before reading their source records.
        jdbc.queryForList("SELECT id FROM fee_types WHERE active=TRUE AND nature='MANDATORY' ORDER BY id FOR UPDATE", Long.class);
        jdbc.queryForList("SELECT id FROM apartments ORDER BY id FOR UPDATE", Long.class);
        var fees = jdbc.queryForList("""
            SELECT f.id,f.name,f.unit,f.calculation_type,r.id AS rate_id,r.unit_price FROM fee_types f LEFT JOIN fee_rates r ON r.id=
              (SELECT fr.id FROM fee_rates fr WHERE fr.fee_type_id=f.id AND fr.effective_month<=?
               ORDER BY fr.effective_month DESC LIMIT 1)
            WHERE f.active=TRUE AND f.nature='MANDATORY' AND f.calculation_type<>'UTILITY_MANUAL' ORDER BY f.id
            """, month);
        var issues = new ArrayList<GenerationIssue>();
        if (fees.isEmpty()) issues.add(new GenerationIssue(null, null, "NO_MANDATORY_FEES", "Chưa có loại phí bắt buộc đang áp dụng.", true));
        var eligibleFees = fees.stream().filter(fee -> usableFee(fee, issues)).toList();
        var homes = jdbc.queryForList("""
            SELECT a.id,a.code,a.area_m2,a.occupancy_status,h.id AS household_id,h.label,head.full_name AS head_name
            FROM apartments a LEFT JOIN households h ON h.apartment_id=a.id AND h.ended_on IS NULL
              AND h.started_on<=DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
              AND EXISTS(SELECT 1 FROM residents r JOIN resident_effective_status s ON s.resident_id=r.id
                WHERE r.household_id=h.id AND r.deleted_at IS NULL AND s.effective_status <> 'DEPARTURE')
            LEFT JOIN residents head ON head.id=h.head_resident_id AND head.deleted_at IS NULL
              AND EXISTS (SELECT 1 FROM resident_effective_status hs WHERE hs.resident_id=head.id AND hs.effective_status <> 'DEPARTURE')
            ORDER BY a.id
            """);
        Map<Long, Map<String, Long>> vehicleCounts = new HashMap<>();
        jdbc.query("""
            SELECT household_id, vehicle_type, COUNT(*) AS quantity
            FROM household_vehicles GROUP BY household_id, vehicle_type
            """, rs -> {
                vehicleCounts.computeIfAbsent(rs.getLong("household_id"), ignored -> new HashMap<>())
                    .put(rs.getString("vehicle_type"), rs.getLong("quantity"));
            });
        Set<ChargeKey> existing = new HashSet<>();
        Map<Long,Set<Long>> billedHouseholds = new HashMap<>();
        jdbc.query("SELECT apartment_id,fee_type_id,household_id FROM charges WHERE period_id=?", rs -> {
            long apartment = rs.getLong(1);
            existing.add(new ChargeKey(apartment, rs.getLong(2)));
            billedHouseholds.computeIfAbsent(apartment, unused -> new HashSet<>()).add(rs.getLong(3));
        }, id);
        var batch = new ArrayList<Object[]>();
        int eligibleHomes = 0;
        for (var home : homes) {
            long apartment = ((Number) home.get("id")).longValue();
            String code = (String) home.get("code");
            String occupancy = (String) home.get("occupancy_status");
            var household = (Number) home.get("household_id");
            if ("VACANT".equals(occupancy) && household == null) {
                issues.add(new GenerationIssue(code, null, "VACANT", "Căn trống.", false));
                continue;
            }
            if (!"OCCUPIED".equals(occupancy) || household == null) {
                issues.add(new GenerationIssue(code, null, "RESIDENCY_REVIEW", "Căn cần rà soát hoặc không có hộ cư trú hiệu lực.", true));
                continue;
            }
            var prior = billedHouseholds.get(apartment);
            if (prior != null && (prior.size() != 1 || !prior.contains(household.longValue()))) {
                issues.add(new GenerationIssue(code, null, "HOUSEHOLD_CHANGED", "Kỳ đã có khoản của hộ khác tại căn này. Giữ công nợ hộ cũ.", true));
                continue;
            }
            eligibleHomes++;
            var area = (BigDecimal) home.get("area_m2");
            for (var fee : eligibleFees) {
                var key = new ChargeKey(apartment, ((Number) fee.get("id")).longValue());
                if (existing.contains(key)) continue;
                var counts = vehicleCounts.getOrDefault(household.longValue(), Map.of());
                var quantity = switch ((String) fee.get("calculation_type")) {
                    case "FLAT" -> BigDecimal.ONE;
                    case "PARKING_CAR" -> BigDecimal.valueOf(counts.getOrDefault("CAR", 0L));
                    case "PARKING_MOTORBIKE" -> BigDecimal.valueOf(counts.getOrDefault("MOTORBIKE", 0L));
                    default -> area;
                };
                if (quantity.signum() == 0) continue;
                var rate = (BigDecimal) fee.get("unit_price");
                var amount = quantity.multiply(rate).setScale(0, RoundingMode.HALF_UP);
                if (amount.precision() > 18) throw conflict("AMOUNT_TOO_LARGE", "Số tiền vượt giới hạn lưu trữ.");
                batch.add(new Object[]{id, key.apartment(), household, key.fee(), fee.get("rate_id"), area, quantity, rate,
                    fee.get("name"), amount, home.get("head_name"), home.get("label"), fee.get("unit")});
            }
        }
        if (eligibleHomes == 0) issues.add(new GenerationIssue(null, null, "NO_ELIGIBLE_HOMES", "Không có căn đủ điều kiện phát sinh khoản mới.", true));
        if (!batch.isEmpty()) {
            jdbc.batchUpdate("""
                INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,fee_rate_id,area_snapshot,
                  quantity_snapshot,rate_snapshot,fee_name_snapshot,amount,head_name_snapshot,household_label_snapshot,fee_unit_snapshot)
                VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                """, batch);
        }
        jdbc.update("DELETE FROM billing_generation_issues WHERE period_id=?", id);
        if (!issues.isEmpty()) {
            jdbc.batchUpdate("""
                INSERT INTO billing_generation_issues(period_id,apartment_code,fee_name,issue_code,message,requires_confirmation)
                VALUES (?,?,?,?,?,?)
                """, issues.stream().map(issue -> new Object[]{id, issue.apartmentCode(), issue.feeName(),
                    issue.code(), issue.message(), issue.requiresConfirmation()}).toList());
        }
        var warnings = issues.stream().filter(GenerationIssue::requiresConfirmation)
            .map(issue -> (issue.feeName() == null ? "" : issue.feeName() + ": ") + issue.message()).distinct().limit(25).toList();
        jdbc.update("UPDATE billing_periods SET generation_warnings=? WHERE id=?",
            warnings.isEmpty() ? null : String.join("\n", warnings), id);
    }

    private boolean usableFee(Map<String, Object> fee, List<GenerationIssue> issues) {
        if (((String) fee.get("calculation_type")).startsWith("PARKING_") && fee.get("rate_id") == null) {
            return false;
        }
        if ("UNCONFIGURED".equals(fee.get("calculation_type")) || fee.get("unit") == null
                || ((String) fee.get("unit")).isBlank()) {
            issues.add(new GenerationIssue(null, (String) fee.get("name"), "FEE_NOT_CONFIGURED", "Chưa cấu hình công thức hoặc đơn vị.", true));
            return false;
        }
        if (fee.get("rate_id") == null) {
            issues.add(new GenerationIssue(null, (String) fee.get("name"), "RATE_NOT_EFFECTIVE", "Chưa có đơn giá hiệu lực cho kỳ.", true));
            return false;
        }
        return true;
    }

    private record GenerationIssue(String apartmentCode, String feeName, String code, String message, boolean requiresConfirmation) {}

    private void requireCurrentOrFuture(LocalDate month) {
        if (month.isBefore(currentMonth())) {
            throw conflict("RETROACTIVE_BILLING_NOT_APPROVED", "Chưa thể phát sinh cho tháng đã qua. Khoản lịch sử vẫn xem và thu được.");
        }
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
        var period = row(PERIOD_VIEW + " WHERE p.id=? GROUP BY p.id", id, "PERIOD_NOT_FOUND", "Không tìm thấy kỳ thu.");
        fillTotals(period);
        return period;
    }

    private static void fillTotals(Map<String, Object> period) {
        var total = new BigDecimal((String) period.get("total"));
        var paid = new BigDecimal((String) period.get("paid"));
        Object confirmed = period.get("requiresConfirmation");
        boolean hasIssues = Boolean.TRUE.equals(confirmed) || confirmed instanceof Number value && value.intValue() != 0;
        period.put("requiresConfirmation", hasIssues || period.get("warnings") != null);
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
