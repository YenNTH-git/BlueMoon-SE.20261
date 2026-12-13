package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.billing.dto.BillingDtos.RateInput;
import vn.edu.hust.bluemoon.billing.dto.FeeTypeDtos.*;
import vn.edu.hust.bluemoon.billing.entity.FeeType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.CalculationType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;
import vn.edu.hust.bluemoon.billing.repository.FeeTypeRepository;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class FeeTypeService {
    private final FeeTypeRepository types;
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate namedJdbc;

    public FeeTypeService(FeeTypeRepository types, JdbcTemplate jdbc) {
        this.types = types;
        this.jdbc = jdbc;
        this.namedJdbc = new NamedParameterJdbcTemplate(jdbc);
    }

    @Transactional(readOnly = true)
    public PageResult<View> list(String code, String search, Nature nature, Boolean active, int page, int size) {
        Specification<FeeType> filter = (root, query, builder) -> builder.conjunction();
        if (code != null && !code.isBlank()) {
            filter = filter.and((root, query, builder) -> builder.equal(root.get("code"), code.strip()));
        }
        if (search != null && !search.isBlank()) {
            filter = filter.and((root, query, builder) -> builder.or(
                builder.gt(builder.locate(root.get("name"), search.strip()), 0),
                builder.gt(builder.locate(root.get("code"), search.strip()), 0)));
        }
        if (nature != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("nature"), nature));
        if (active != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("active"), active));
        Page<FeeType> fees = types.findAll(filter, PageResult.request(page, size));
        if (fees.isEmpty()) return PageResult.from(fees.map(fee -> View.from(fee, null, null)));
        var prices = new HashMap<Long, Map<String, Object>>();
        namedJdbc.queryForList("""
            SELECT r.fee_type_id, CAST(r.unit_price AS CHAR) AS unitPrice,
              DATE_FORMAT(r.effective_month, '%Y-%m') AS effectiveMonth
            FROM fee_rates r WHERE r.fee_type_id IN (:fees) AND r.effective_month=(
              SELECT MAX(v.effective_month) FROM fee_rates v
              WHERE v.fee_type_id=r.fee_type_id AND v.effective_month<=:month)
            """, Map.of("fees", fees.stream().map(FeeType::id).toList(), "month", BillingPeriodService.currentMonth()))
            .forEach(row -> prices.put(((Number) row.get("fee_type_id")).longValue(), row));
        return PageResult.from(fees.map(fee -> view(fee, prices.getOrDefault(fee.id(), Map.of()))));
    }

    @Transactional
    public View create(Create input, long actor) {
        rejectReservedFormula(input.calculationType());
        LocalDate month = BillingPeriodService.firstDay(input.effectiveMonth());
        String code = "F-" + UUID.randomUUID().toString().replace("-", "").substring(0, 30);
        FeeType fee = types.saveAndFlush(new FeeType(code, input.name().strip(), input.description().strip(),
            input.unit().strip(), input.calculationType()));
        insertRate(fee.id(), month, input.unitPrice(), "Giá ban đầu", actor);
        return detailView(fee);
    }

    @Transactional
    public View update(long id, Update input) {
        FeeType fee = get(id, true);
        if (input.nature() != null && fee.nature() != input.nature()) {
            throw new ApiException(HttpStatus.CONFLICT, "FEE_NATURE_FIXED", "Không thể thay đổi loại bắt buộc hoặc tự nguyện.");
        }
        var formula = input.calculationType() == null ? fee.calculationType() : input.calculationType();
        if (fee.calculationType() == CalculationType.UTILITY_MANUAL || formula != fee.calculationType()) {
            rejectReservedFormula(formula);
        }
        if (fee.calculationType() != CalculationType.UNCONFIGURED && fee.calculationType() != formula) {
            throw new ApiException(HttpStatus.CONFLICT, "FEE_FORMULA_FIXED", "Không thể thay đổi công thức đã thiết lập.");
        }
        String description = input.description() == null ? fee.description() : input.description().strip();
        String unit = input.unit() == null ? fee.unit() : input.unit().strip();
        if (formula != CalculationType.UNCONFIGURED && (unit == null || unit.isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FEE_UNIT_REQUIRED", "Nhập đơn vị trước khi áp dụng công thức.");
        }
        fee.update(input.name().strip(), description, unit, formula, input.active());
        return detailView(fee);
    }

    private void rejectReservedFormula(CalculationType formula) {
        if (formula == CalculationType.UTILITY_MANUAL) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UTILITY_FEE_RESERVED",
                "Loại phí thu hộ được thiết lập sẵn. Thủ quỹ nhập số tiền tại Khoản phải thu.");
        }
        if (formula.parking()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PARKING_FEE_RESERVED",
                "Dùng loại phí gửi xe đã có trong danh mục để tránh tính phí hai lần.");
        }
    }

    @Transactional(readOnly = true)
    public View detail(long id) {
        return detailView(get(id, false));
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String, Object>> rates(long typeId, int page, int size) {
        get(typeId, false);
        var paging = PageResult.request(page, size);
        var month = BillingPeriodService.currentMonth();
        var rows = jdbc.queryForList("""
            SELECT CAST(r.id AS CHAR) AS id, DATE_FORMAT(r.effective_month, '%Y-%m') AS effectiveMonth,
              CAST(r.unit_price AS CHAR) AS unitPrice, CAST(r.created_by AS CHAR) AS createdBy, r.reason,
              CASE WHEN r.effective_month>? THEN 'UPCOMING' WHEN r.effective_month=(
                SELECT MAX(v.effective_month) FROM fee_rates v WHERE v.fee_type_id=r.fee_type_id
                  AND v.effective_month<=?) THEN 'CURRENT' ELSE 'EXPIRED' END AS status
            FROM fee_rates r WHERE r.fee_type_id=? ORDER BY r.effective_month DESC LIMIT ? OFFSET ?
            """, month, month, typeId, size, paging.getOffset());
        return new PageResult<>(rows, page, size, Objects.requireNonNull(
            jdbc.queryForObject("SELECT COUNT(*) FROM fee_rates WHERE fee_type_id=?", Long.class, typeId)));
    }

    @Transactional
    public Map<String, Object> addRate(long typeId, RateInput input, long actor) {
        var fee = get(typeId, true);
        if (fee.nature() != Nature.MANDATORY || !fee.active() || fee.calculationType() == CalculationType.UTILITY_MANUAL) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RATE_NOT_APPLICABLE",
                "Chỉ lập đơn giá cho loại phí bắt buộc đang áp dụng.");
        }
        var month = BillingPeriodService.firstDay(input.effectiveMonth());
        if (month.isBefore(BillingPeriodService.currentMonth())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "RATE_MONTH_PAST", "Tháng hiệu lực phải từ tháng hiện tại.");
        }
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM fee_rates WHERE fee_type_id=? AND effective_month=?)
            """, Boolean.class, typeId, month))) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_RATE", "Loại phí đã có đơn giá cho tháng hiệu lực này.");
        }
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(
              SELECT 1 FROM charges c JOIN billing_periods p ON p.id=c.period_id
              WHERE c.fee_type_id=? AND p.billing_month>=?
                AND NOT EXISTS (SELECT 1 FROM fee_rates v WHERE v.fee_type_id=c.fee_type_id
                  AND v.effective_month>? AND v.effective_month<=p.billing_month))
            """, Boolean.class, typeId, month, month))) {
            throw new ApiException(HttpStatus.CONFLICT, "RATE_AFFECTS_EXISTING_CHARGE",
                "Đơn giá mới có tháng hiệu lực ảnh hưởng khoản phải thu đã lập.");
        }
        var id = insertRate(typeId, month, input.unitPrice(), input.reason().strip(), actor);
        return Map.of("id", Long.toString(id), "effectiveMonth", input.effectiveMonth().toString(),
            "unitPrice", input.unitPrice().toPlainString(), "reason", input.reason().strip(),
            "status", month.equals(BillingPeriodService.currentMonth()) ? "CURRENT" : "UPCOMING",
            "createdBy", Long.toString(actor));
    }

    private long insertRate(long typeId, LocalDate month, BigDecimal price, String reason, long actor) {
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement("""
                INSERT INTO fee_rates (fee_type_id,effective_month,unit_price,reason,created_by) VALUES (?,?,?,?,?)
                """, Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, typeId);
            statement.setObject(2, month);
            statement.setBigDecimal(3, price);
            statement.setString(4, reason);
            statement.setLong(5, actor);
            return statement;
        }, key);
        long id = Objects.requireNonNull(key.getKey()).longValue();
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),'CREATE_RATE','FEE_RATE',?)
            """, actor, id);
        return id;
    }

    private FeeType get(long id, boolean lock) {
        var fee = lock ? types.lockById(id) : types.findById(id);
        return fee.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FEE_TYPE_NOT_FOUND", "Không tìm thấy loại phí."));
    }

    private View detailView(FeeType fee) {
        var price = jdbc.queryForList("""
            SELECT CAST(unit_price AS CHAR) AS unitPrice, DATE_FORMAT(effective_month, '%Y-%m') AS effectiveMonth
            FROM fee_rates WHERE fee_type_id=? AND effective_month<=? ORDER BY effective_month DESC LIMIT 1
            """, fee.id(), BillingPeriodService.currentMonth()).stream().findFirst().orElseGet(Map::of);
        return view(fee, price);
    }

    private View view(FeeType fee, Map<String, Object> price) {
        return View.from(fee, (String) price.get("unitPrice"), (String) price.get("effectiveMonth"));
    }
}
