package vn.edu.hust.bluemoon.billing.service;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.sql.Statement;
import java.time.YearMonth;
import java.util.Objects;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class UtilityChargeService {
    public enum Kind { ELECTRICITY, WATER, INTERNET }

    public record Input(@NotBlank @Size(max = 32) String apartmentCode,
                        @NotNull YearMonth month, @NotNull Kind kind,
                        @NotNull @Positive @Digits(integer = 12, fraction = 0) BigDecimal amount) {}

    private final JdbcTemplate jdbc;
    private final MandatoryCollectionService collection;

    public UtilityChargeService(JdbcTemplate jdbc, MandatoryCollectionService collection) {
        this.jdbc = jdbc;
        this.collection = collection;
    }

    @Transactional
    public MandatoryCollectionService.Charge create(Input input, long actor) {
        var month = BillingPeriodService.firstDay(input.month());
        var periods = jdbc.queryForList("""
            SELECT id,status FROM billing_periods WHERE billing_month=? FOR UPDATE
            """, month);
        if (periods.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "UTILITY_PERIOD_MISSING", "Tháng này chưa có kỳ thu.");
        }
        var period = periods.get(0);
        if (!"DRAFT".equals(period.get("status"))) {
            throw conflict("UTILITY_PERIOD_FINALIZED", "Kỳ đã chốt. Chỉ có thể thu các khoản đã lập.");
        }

        var fee = jdbc.queryForMap("""
            SELECT id,name,unit FROM fee_types WHERE code=? AND calculation_type='UTILITY_MANUAL'
            """, "UTILITY-" + input.kind().name());
        var homes = jdbc.queryForList("""
            SELECT id,area_m2,occupancy_status FROM apartments WHERE code=? FOR UPDATE
            """, input.apartmentCode().strip());
        if (homes.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "UTILITY_APARTMENT_MISSING", "Không tìm thấy mã căn.");
        }
        var home = homes.get(0);
        if (!"OCCUPIED".equals(home.get("occupancy_status"))) {
            throw vacant();
        }
        var households = jdbc.queryForList("""
            SELECT h.id,h.label,head.full_name AS head_name
            FROM households h
            LEFT JOIN residents head ON head.id=h.head_resident_id AND head.deleted_at IS NULL
              AND EXISTS (SELECT 1 FROM resident_effective_status hs
                WHERE hs.resident_id=head.id AND hs.effective_status<>'DEPARTURE')
            WHERE h.apartment_id=? AND h.ended_on IS NULL AND h.started_on<=DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
              AND EXISTS (SELECT 1 FROM residents r JOIN resident_effective_status s ON s.resident_id=r.id
                WHERE r.household_id=h.id AND r.deleted_at IS NULL AND s.effective_status<>'DEPARTURE')
            """, home.get("id"));
        if (households.size() != 1) {
            throw vacant();
        }
        var household = households.get(0);
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM charges WHERE period_id=? AND apartment_id=? AND household_id<>?)
            """, Boolean.class, period.get("id"), home.get("id"), household.get("id")))) {
            throw conflict("UTILITY_HOUSEHOLD_CHANGED", "Căn đã có khoản phải thu cho hộ khác trong kỳ này.");
        }
        var key = new GeneratedKeyHolder();
        try {
            jdbc.update(connection -> {
                var statement = connection.prepareStatement("""
                    INSERT INTO charges(period_id,apartment_id,household_id,fee_type_id,area_snapshot,
                      quantity_snapshot,rate_snapshot,fee_name_snapshot,amount,head_name_snapshot,
                      household_label_snapshot,fee_unit_snapshot)
                    VALUES (?,?,?,?,?,1,?,?,?,?,?,?)
                    """, Statement.RETURN_GENERATED_KEYS);
                statement.setObject(1, period.get("id"));
                statement.setObject(2, home.get("id"));
                statement.setObject(3, household.get("id"));
                statement.setObject(4, fee.get("id"));
                statement.setObject(5, home.get("area_m2"));
                statement.setBigDecimal(6, input.amount());
                statement.setObject(7, fee.get("name"));
                statement.setBigDecimal(8, input.amount());
                statement.setObject(9, household.get("head_name"));
                statement.setObject(10, household.get("label"));
                statement.setObject(11, fee.get("unit"));
                return statement;
            }, key);
        } catch (DuplicateKeyException duplicate) {
            throw conflict("UTILITY_CHARGE_EXISTS", "Căn này đã có khoản thu hộ cùng loại trong kỳ.");
        }
        long id = Objects.requireNonNull(key.getKey()).longValue();
        jdbc.update("UPDATE billing_periods SET revision=revision+1 WHERE id=?", period.get("id"));
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),'UTILITY_CHARGE_CREATE','CHARGE',?)
            """, actor, id);
        return collection.detail(id);
    }

    private ApiException vacant() {
        return conflict("UTILITY_APARTMENT_VACANT", "Chỉ lập khoản thu hộ cho căn đang có hộ cư trú.");
    }

    private ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }
}
