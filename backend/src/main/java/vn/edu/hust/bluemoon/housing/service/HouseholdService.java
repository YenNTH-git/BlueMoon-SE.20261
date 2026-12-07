package vn.edu.hust.bluemoon.housing.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Map;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Isolation;
import vn.edu.hust.bluemoon.common.dto.CsvDocument;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.entity.Apartment.Status;
import vn.edu.hust.bluemoon.housing.entity.Household;
import vn.edu.hust.bluemoon.housing.entity.Resident;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.entity.Resident.Verification;
import vn.edu.hust.bluemoon.housing.repository.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class HouseholdService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final HouseholdRepository households;
    private final ResidentRepository residents;
    private final ApartmentRepository apartments;
    private final JdbcTemplate jdbc;

    public HouseholdService(HouseholdRepository households, ResidentRepository residents, ApartmentRepository apartments, JdbcTemplate jdbc) {
        this.households = households;
        this.residents = residents;
        this.apartments = apartments;
        this.jdbc = jdbc;
    }

    public enum EventType {
        ARRIVAL, DEPARTURE, TEMP_STAY, TEMP_ABSENCE;

        boolean temporary() { return this == TEMP_STAY || this == TEMP_ABSENCE; }
    }

    public enum Scope { CURRENT, HISTORY, ALL }

    @Transactional(readOnly = true)
    public PageResult<ResidentView> residents(String search, String apartmentCode, HouseholdRole role,
            ResidencyType residencyType, Verification verification, Scope scope, String status, Long householdId, int page, int size) {
        return PageResult.from(residents.findAll(filter(search, apartmentCode, role, residencyType, verification,
            scope, status, householdId), PageResult.request(page, size)).map(ResidentView::from));
    }

    private Specification<Resident> filter(String search, String apartmentCode, HouseholdRole role,
            ResidencyType residencyType, Verification verification, Scope scope, String status, Long householdId) {
        Specification<Resident> filter = (root, query, c) -> {
            var current = c.and(c.isNull(root.get("household").get("endedOn")),
                c.notEqual(root.get("effectiveStatus"), "DEPARTURE"));
            return c.and(c.isNull(root.get("deletedAt")), switch (scope) {
                case CURRENT -> current;
                case HISTORY -> c.not(current);
                case ALL -> c.conjunction();
            });
        };
        if (search != null && !search.isBlank()) {
            String term = ApartmentService.like(search);
            filter = filter.and((root, query, c) -> c.or(c.like(root.get("fullName"), term, '!'),
                c.like(root.get("residentCode"), term, '!'), c.like(root.get("phone"), term, '!')));
        }
        if (apartmentCode != null && !apartmentCode.isBlank()) {
            filter = filter.and((root, query, c) -> c.equal(root.get("household").get("apartment").get("code"),
                apartmentCode.strip().toUpperCase(Locale.ROOT)));
        }
        if (role != null) filter = filter.and((r, q, c) -> c.equal(r.get("householdRole"), role));
        if (residencyType != null) filter = filter.and((r, q, c) -> c.equal(r.get("residencyType"), residencyType));
        if (verification != null) filter = filter.and((r, q, c) -> c.equal(r.get("verificationStatus"), verification));
        if (status != null && !status.isBlank()) filter = filter.and((r, q, c) -> c.equal(r.get("effectiveStatus"), status));
        if (householdId != null) filter = filter.and((r, q, c) -> c.equal(r.get("household").get("id"), householdId));
        return filter;
    }

    @Transactional
    public CsvDocument export(String apartmentCode, String status, long actor) {
        if ((apartmentCode == null || apartmentCode.isBlank()) && (status == null || status.isBlank())) {
            throw bad("EXPORT_FILTER_REQUIRED", "Chọn mã căn hoặc trạng thái cư trú trước khi xuất.");
        }
        if (apartmentCode != null && apartmentCode.length() > 32 || status != null && status.length() > 24) {
            throw bad("INVALID_EXPORT_FILTER", "Bộ lọc xuất không hợp lệ.");
        }
        var csv = new CsvDocument();
        csv.row("Mã nhân khẩu", "Họ và tên", "Căn hộ", "Hộ gia đình", "Vai trò", "Loại cư trú", "Trạng thái");
        var selection = filter(null, apartmentCode, null, null, null, Scope.ALL, status, null);
        int page = 0;
        while (true) {
            var rows = residents.findAll(selection, PageResult.request(page++, 100));
            for (Resident resident : rows) {
                var row = ResidentView.from(resident);
                csv.row(row.code(), row.fullName(), row.apartmentCode(), row.householdLabel(),
                    row.role(), row.residencyType(), row.currentStatus());
            }
            if (!rows.hasNext()) break;
        }
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id,metadata)
            VALUES (?,CURRENT_TIMESTAMP(6),'EXPORT_RESIDENTS','RESIDENT_EXPORT',?,
                JSON_OBJECT('apartmentCode',?,'status',?,'fields','code,fullName,apartmentCode,householdLabel,role,residencyType,currentStatus'))
            """, actor, actor, apartmentCode, status);
        return csv;
    }

    @Transactional(readOnly = true)
    public ResidentView detail(long id) {
        return ResidentView.from(residents.findVisible(id).orElseThrow(HouseholdService::missing));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResidentView addResident(ResidentInput input, long actor) {
        String code = input.apartmentCode().strip().toUpperCase(Locale.ROOT);
        String name = validateName(input.fullName());
        String phone = validatePhone(input.phone());
        var apartment = apartments.lockByCode(code).orElseThrow(ApartmentService::missing);
        var household = households.findByApartmentIdAndEndedOnIsNull(apartment.id()).orElse(null);
        var today = LocalDate.now(VIETNAM);
        if (household != null && residents.countCurrentMembers(apartment.id()) == 0
                && apartment.status() != Status.VACANT) {
            throw conflict("HOUSEHOLD_REVIEW_REQUIRED", "Hộ cũ không còn người hiện hành. Xác nhận căn trống trước khi thêm hộ mới.");
        }
        if (household == null) {
            String label = input.householdLabel() == null || input.householdLabel().isBlank()
                ? apartment.code() : input.householdLabel().strip();
            LocalDate start = input.householdStartedOn() == null ? today : input.householdStartedOn();
            if (start.getYear() < 1000 || start.isAfter(today)
                    || households.latestEnd(apartment.id()).map(start::isBefore).orElse(false)) {
                throw bad("INVALID_HOUSEHOLD_START", "Ngày bắt đầu hộ không được ở tương lai hoặc chồng với hộ trước.");
            }
            household = households.save(new Household(apartment, label, start));
            audit(actor, "CREATE_HOUSEHOLD", "HOUSEHOLD", household.id());
        }
        if (household.startedOn().isAfter(today)) {
            throw conflict("HOUSEHOLD_REVIEW_REQUIRED", "Ngày bắt đầu của hộ nằm trong tương lai. Cần rà soát hồ sơ.");
        }
        if (input.role() == HouseholdRole.HEAD && household.headResidentId() != null) {
            throw conflict("HOUSEHOLD_HEAD_EXISTS", "Căn hộ đã có chủ hộ.");
        }
        Resident resident = residents.saveAndFlush(new Resident(household, name, phone, input.role(), input.residencyType()));
        if (resident.role() == HouseholdRole.HEAD) household.setHead(resident.id());
        apartment.setStatus(Status.OCCUPIED);
        audit(actor, "CREATE_RESIDENT", "RESIDENT", resident.id());
        return ResidentView.from(resident);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResidentView update(long id, ProfileInput input, long actor) {
        Resident resident = lockResident(id);
        resident.updateProfile(validateName(input.fullName()), validatePhone(input.phone()), input.residencyType());
        audit(actor, "UPDATE_RESIDENT", "RESIDENT", id);
        return ResidentView.from(resident);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ResidentView verify(long id, long actor) {
        Resident resident = lockResident(id);
        resident.verify();
        audit(actor, "VERIFY_RESIDENT", "RESIDENT", id);
        return ResidentView.from(resident);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(long id, long actor) {
        Resident resident = lockResident(id);
        removeHead(resident);
        resident.delete(Instant.now());
        closeIfEmpty(resident.household(), LocalDate.now(VIETNAM), actor);
        audit(actor, "SOFT_DELETE_RESIDENT", "RESIDENT", id);
    }

    @Transactional(readOnly = true)
    public PageResult<HouseholdView> listHouseholds(String search, Boolean active, int page, int size) {
        Specification<Household> selection = (h, q, c) -> {
            var name = search == null || search.isBlank() ? c.conjunction() : c.or(
                c.like(h.get("label"), ApartmentService.like(search), '!'),
                c.like(h.get("apartment").get("code"), ApartmentService.like(search), '!'));
            var state = active == null ? c.conjunction() : active ? c.isNull(h.get("endedOn")) : c.isNotNull(h.get("endedOn"));
            return c.and(name, state);
        };
        return PageResult.from(households.findAll(selection, PageResult.request(page, size)).map(this::householdView));
    }

    @Transactional(readOnly = true)
    public HouseholdView household(long id) {
        return householdView(households.findById(id).orElseThrow(HouseholdService::missingHousehold));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public HouseholdView rename(long id, HouseholdInput input, long actor) {
        Household household = lockHousehold(id);
        household.rename(input.label().strip());
        audit(actor, "RENAME_HOUSEHOLD", "HOUSEHOLD", id);
        return householdView(household);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public HouseholdView changeHead(long id, long residentId, long actor) {
        Household household = lockHousehold(id);
        Resident next = residents.lockMember(residentId, id).orElse(null);
        if (next == null || "DEPARTURE".equals(next.effectiveStatus())) {
            throw conflict("INVALID_HEAD", "Chủ hộ phải là thành viên hiện hành của hộ này.");
        }
        Long previous = household.headResidentId();
        if (previous != null && previous.equals(next.id())) return householdView(household);
        if (previous != null) {
            residents.findById(previous).ifPresent(resident -> resident.setRole(HouseholdRole.MEMBER));
            residents.flush();
        }
        next.setRole(HouseholdRole.HEAD);
        household.setHead(next.id());
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id,metadata)
            VALUES (?,CURRENT_TIMESTAMP(6),'CHANGE_HOUSEHOLD_HEAD','HOUSEHOLD',?,
                JSON_OBJECT('previousHeadId',?,'newHeadId',?))
            """, actor, id, previous, next.id());
        return householdView(household);
    }

    @Transactional(readOnly = true)
    public Timeline history(long id, int page, int size) {
        Resident resident = residents.findVisible(id).orElseThrow(HouseholdService::missing);
        var paging = PageResult.request(page, size);
        var items = jdbc.query("""
            SELECT e.id,e.event_type,e.start_on,e.end_on,e.recorded_at,a.display_name
            FROM residency_events e JOIN accounts a ON a.id=e.recorded_by
            WHERE e.resident_id=? ORDER BY e.start_on DESC,e.id DESC LIMIT ? OFFSET ?
            """, (rs, index) -> new ResidencyEvent(rs.getString(1), EventType.valueOf(rs.getString(2)),
                rs.getObject(3, LocalDate.class), rs.getObject(4, LocalDate.class),
                rs.getTimestamp(5).toInstant(), rs.getString(6)), id, size, paging.getOffset());
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM residency_events WHERE resident_id=?", Long.class, id);
        return new Timeline(items, page, size, total, resident.effectiveStatus());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Map<String, String> record(long id, EventType type, LocalDate start, LocalDate end, long actor) {
        var resident = lockResident(id);
        var today = LocalDate.now(VIETNAM);
        if (start.isBefore(resident.household().startedOn()) || start.isAfter(today)
                || type.temporary() != (end != null) || end != null && (end.isBefore(start) || end.getYear() > 9999)) {
            throw bad("INVALID_RESIDENCY_DATES", "Ngày bắt đầu phải nằm từ ngày lập hộ đến hôm nay. Đợt tạm cần ngày kết thúc hợp lệ.");
        }
        boolean overlap = Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM residency_events WHERE resident_id=?
              AND (start_on>=? OR end_on>=?))
            """, Boolean.class, id, start, start));
        if (overlap) throw conflict("RESIDENCY_OVERLAP", "Ngày bắt đầu phải sau biến động gần nhất và ngoài đợt tạm đã ghi.");
        String current = resident.effectiveStatus();
        boolean departed = "DEPARTURE".equals(current);
        if (departed && type != EventType.ARRIVAL || type == EventType.ARRIVAL && !departed
                && !"RECORDED".equals(current)) {
            throw conflict("INVALID_RESIDENCY_TRANSITION", "Loại biến động không phù hợp với trạng thái cư trú hiện tại.");
        }
        jdbc.update("""
            INSERT INTO residency_events(resident_id,event_type,start_on,end_on,recorded_at,recorded_by)
            VALUES (?,?,?,?,CURRENT_TIMESTAMP(6),?)
            """, id, type.name(), start, end, actor);
        if (!type.temporary()) resident.setCurrentStatus(type.name());
        if (type == EventType.DEPARTURE) {
            removeHead(resident);
            closeIfEmpty(resident.household(), start, actor);
        } else if (type == EventType.ARRIVAL) {
            resident.household().apartment().setStatus(Status.OCCUPIED);
        }
        audit(actor, "RECORD_RESIDENCY", "RESIDENT", id);
        String effective = jdbc.queryForObject("""
            SELECT effective_status FROM resident_effective_status WHERE resident_id=?
            """, String.class, id);
        return Map.of("currentStatus", effective);
    }

    private void closeIfEmpty(Household household, LocalDate date, long actor) {
        residents.flush();
        var apartment = household.apartment();
        if (residents.countCurrentMembers(apartment.id()) == 0) {
            LocalDate lastDeparture = jdbc.queryForObject("""
                SELECT MAX(e.start_on) FROM residency_events e JOIN residents r ON r.id=e.resident_id
                WHERE r.household_id=? AND e.event_type='DEPARTURE'
                """, (rs, index) -> rs.getObject(1, LocalDate.class), household.id());
            household.end(lastDeparture != null && lastDeparture.isAfter(date) ? lastDeparture : date);
            apartment.setStatus(Status.VACANT);
            audit(actor, "END_HOUSEHOLD", "HOUSEHOLD", household.id());
        }
    }

    private void removeHead(Resident resident) {
        if (resident.id().equals(resident.household().headResidentId())) {
            resident.household().setHead(null);
            resident.setRole(HouseholdRole.MEMBER);
        }
    }

    private Resident lockResident(long id) {
        long apartment = residents.apartmentOfCurrent(id).orElseThrow(HouseholdService::missing);
        apartments.lockById(apartment).orElseThrow(ApartmentService::missing);
        return residents.lockCurrent(id).orElseThrow(HouseholdService::missing);
    }

    private Household lockHousehold(long id) {
        long apartmentId = households.findApartmentId(id).orElseThrow(HouseholdService::missingHousehold);
        apartments.lockById(apartmentId).orElseThrow(ApartmentService::missing);
        var household = households.lockById(id).orElseThrow(HouseholdService::missingHousehold);
        if (household.endedOn() != null) throw conflict("HOUSEHOLD_ENDED", "Hộ đã kết thúc và chỉ có thể xem.");
        return household;
    }

    private HouseholdView householdView(Household h) {
        return new HouseholdView(h.id().toString(), h.apartment().code(), h.label(), h.startedOn(), h.endedOn(),
            h.headResidentId() == null ? null : h.headResidentId().toString(),
            h.headResidentId() == null ? null : residents.findById(h.headResidentId()).map(Resident::fullName).orElse(null),
            jdbc.queryForObject("SELECT CAST(COALESCE(SUM(balance),0) AS CHAR) FROM mandatory_charge_debt WHERE household_id=?",
                String.class, h.id()));
    }

    private void audit(long actor, String action, String resource, long id) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,?,?)
            """, actor, action, resource, id);
    }

    private static String validateName(String value) {
        String name = value.strip();
        if (name.length() < 3) throw bad("INVALID_NAME", "Họ tên cần ít nhất 3 ký tự.");
        return name;
    }

    private static String validatePhone(String value) {
        if (value == null || value.isBlank()) return null;
        String phone = value.strip();
        if (phone.chars().filter(Character::isDigit).count() < 9) {
            throw bad("INVALID_PHONE", "Điện thoại cần ít nhất 9 chữ số.");
        }
        return phone;
    }

    private static ApiException bad(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    private static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "RESIDENT_NOT_FOUND", "Không tìm thấy hồ sơ nhân khẩu.");
    }

    private static ApiException missingHousehold() {
        return new ApiException(HttpStatus.NOT_FOUND, "HOUSEHOLD_NOT_FOUND", "Không tìm thấy hộ gia đình.");
    }

    public record HouseholdView(String id, String apartmentCode, String label, LocalDate startedOn,
        LocalDate endedOn, String headResidentId, String headName, String balance) {}
    public record ResidencyEvent(String id, EventType type, LocalDate startOn, LocalDate endOn,
        Instant recordedAt, String recordedBy) {}
    public record Timeline(List<ResidencyEvent> items, int page, int size, long total, String currentStatus) {}
}
