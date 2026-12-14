package vn.edu.hust.bluemoon.housing.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.transaction.annotation.Isolation;
import vn.edu.hust.bluemoon.housing.repository.HouseholdRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.ApartmentDtos.*;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.ResidentView;
import vn.edu.hust.bluemoon.housing.entity.Apartment;
import vn.edu.hust.bluemoon.housing.entity.Apartment.Status;
import vn.edu.hust.bluemoon.housing.entity.Resident;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.repository.ApartmentRepository;
import vn.edu.hust.bluemoon.housing.repository.ResidentRepository;

@Service
public class ApartmentService {
    private static final Pattern APARTMENT_CODE = Pattern.compile("A-([1-9][0-9]?)([0-9]{2})");

    private final ApartmentRepository apartments;
    private final ResidentRepository residents;
    private final JdbcTemplate jdbc;
    private final HouseholdRepository households;

    public ApartmentService(ApartmentRepository apartments, ResidentRepository residents, JdbcTemplate jdbc,
            HouseholdRepository households) {
        this.apartments = apartments;
        this.residents = residents;
        this.jdbc = jdbc;
        this.households = households;
    }

    @PreAuthorize("hasAnyRole('ADMIN','CASHIER')")
    @Transactional(readOnly = true)
    public PageResult<View> list(String search, Integer floor, Status status, int page, int size) {
        Specification<Apartment> filter = (root, query, builder) -> builder.conjunction();
        if (search != null && !search.isBlank()) {
            String term = like(search);
            filter = filter.and((root, query, builder) -> {
                var matchingHead = query.subquery(Long.class);
                var resident = matchingHead.from(Resident.class);
                var household = resident.join("household");
                matchingHead.select(resident.get("id")).where(
                    builder.equal(household.get("apartment"), root),
                    builder.isNull(household.get("endedOn")),
                    builder.isNull(resident.get("deletedAt")),
                    builder.notEqual(resident.get("effectiveStatus"), "DEPARTURE"),
                    builder.equal(resident.get("householdRole"), HouseholdRole.HEAD),
                    builder.like(resident.get("fullName"), term, '!'));
                return builder.or(builder.like(root.get("code"), term, '!'),
                    builder.like(root.get("tower"), term, '!'), builder.exists(matchingHead));
            });
        }
        if (floor != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("floor"), floor));
        if (status != null) filter = filter.and((root, query, builder) -> builder.equal(root.get("occupancyStatus"), status));
        var result = apartments.findAll(filter, PageResult.request(page, size));
        var ids = result.stream().map(Apartment::id).toList();
        Map<Long, List<ResidentView>> members = ids.isEmpty() ? Map.of() : residents.currentMembers(ids).stream()
            .collect(Collectors.groupingBy(resident -> resident.household().apartment().id(),
                Collectors.mapping(ResidentView::from, Collectors.toList())));
        return PageResult.from(result.map(apartment -> View.from(apartment, members.getOrDefault(apartment.id(), List.of()))));
    }

    @PreAuthorize("hasAnyRole('ADMIN','CASHIER')")
    @Transactional(readOnly = true)
    public Detail detail(long id) {
        return detailOf(apartments.findById(id).orElseThrow(ApartmentService::missing));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<String> codes() {
        return apartments.codes();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Detail create(Create input, long actor) {
        String code = input.code().strip().toUpperCase(Locale.ROOT);
        var parts = APARTMENT_CODE.matcher(code);
        if (!parts.matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APARTMENT_CODE", "Nhập mã căn tòa A, ví dụ A-1203.");
        }
        if (input.status() == Status.OCCUPIED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "APARTMENT_HAS_NO_RESIDENTS", "Căn mới sẽ chuyển sang đang ở khi có nhân khẩu.");
        }
        int floor = Integer.parseInt(parts.group(1));
        if (floor < 1 || floor > 30 || "00".equals(parts.group(2))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APARTMENT_CODE",
                "Tòa A có tầng 1–30. Hai số cuối của mã căn phải từ 01 đến 99.");
        }
        // Serialize creates in building A so the per-floor area check sees committed rows (V23).
        BigDecimal siteArea = jdbc.queryForObject(
            "SELECT site_area_m2 FROM buildings WHERE code = 'A' FOR UPDATE", BigDecimal.class);
        if (siteArea != null) {
            if (input.areaM2().compareTo(siteArea) > 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "APARTMENT_AREA_EXCEEDS_SITE",
                    "Diện tích căn không được vượt diện tích khu đất " + siteArea.stripTrailingZeros().toPlainString() + " m².");
            }
            BigDecimal used = jdbc.queryForObject(
                "SELECT COALESCE(SUM(area_m2), 0) FROM apartments WHERE tower = 'A' AND floor = ?", BigDecimal.class, floor);
            if (used.add(input.areaM2()).compareTo(siteArea) > 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "FLOOR_AREA_EXCEEDS_SITE",
                    "Tổng diện tích các căn tầng " + floor + " vượt " + siteArea.stripTrailingZeros().toPlainString()
                        + " m². Còn trống " + siteArea.subtract(used).max(BigDecimal.ZERO).stripTrailingZeros().toPlainString() + " m².");
            }
        }
        try {
            var apartment = apartments.saveAndFlush(new Apartment(code, "A", floor, input.areaM2()));
            audit(actor, "CREATE_APARTMENT", "APARTMENT", apartment.id());
            return new Detail(View.from(apartment, List.of()), "0", List.of());
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_APARTMENT_CODE", "Mã căn hộ đã tồn tại.");
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Detail update(long id, Update input, long actor) {
        Apartment apartment = apartments.lockById(id).orElseThrow(ApartmentService::missing);
        long members = residents.countCurrentMembers(id);
        if (input.status() == Status.VACANT && members > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "APARTMENT_HAS_RESIDENTS", "Không thể chuyển căn còn nhân khẩu sang còn trống.");
        }
        if (input.status() == Status.OCCUPIED && members == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "APARTMENT_HAS_NO_RESIDENTS", "Căn đang ở phải có nhân khẩu.");
        }
        if (input.status() == Status.VACANT) {
            households.findByApartmentIdAndEndedOnIsNull(id).ifPresent(household -> {
                LocalDate today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
                if (today.isBefore(household.startedOn())) {
                    throw new ApiException(HttpStatus.CONFLICT, "HOUSEHOLD_REVIEW_REQUIRED", "Ngày bắt đầu của hộ nằm trong tương lai. Cần rà soát hồ sơ.");
                }
                household.end(today);
                audit(actor, "END_HOUSEHOLD", "HOUSEHOLD", household.id());
            });
        }
        apartment.setStatus(input.status());
        audit(actor, "UPDATE_APARTMENT_STATUS", "APARTMENT", id);
        return detailOf(apartment);
    }

    private Detail detailOf(Apartment apartment) {
        var members = residents.currentMembers(List.of(apartment.id())).stream().map(ResidentView::from).toList();
        BigDecimal balance = jdbc.queryForObject("""
            SELECT COALESCE(SUM(balance), 0) FROM mandatory_charge_debt WHERE apartment_id=?
            """, BigDecimal.class, apartment.id());
        return new Detail(View.from(apartment, members), balance.toPlainString(), members);
    }

    private void audit(long actor, String action, String resource, long id) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,?,?)
            """, actor, action, resource, id);
    }

    static String like(String value) {
        return "%" + value.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }

    static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "APARTMENT_NOT_FOUND", "Không tìm thấy căn hộ.");
    }
}
