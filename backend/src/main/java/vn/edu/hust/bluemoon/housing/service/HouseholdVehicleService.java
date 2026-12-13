package vn.edu.hust.bluemoon.housing.service;

import java.util.Locale;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class HouseholdVehicleService {
    private static final String LIST = """
        SELECT CAST(v.id AS CHAR) AS id,a.code AS apartmentCode,r.full_name AS headName,
          v.vehicle_type AS vehicleType,v.plate
        FROM household_vehicles v JOIN households h ON h.id=v.household_id
        JOIN apartments a ON a.id=h.apartment_id JOIN residents r ON r.id=v.registered_head_id
        """;
    private final JdbcTemplate jdbc;

    public HouseholdVehicleService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String, Object>> list(String apartmentCode, int page, int size) {
        var paging = PageResult.request(page, size);
        String code = apartmentCode.strip();
        long total = jdbc.queryForObject("""
            SELECT COUNT(*) FROM household_vehicles v JOIN households h ON h.id=v.household_id
              JOIN apartments a ON a.id=h.apartment_id WHERE LOCATE(?, a.code)>0 OR ?=''
            """, Long.class, code, code);
        var rows = jdbc.queryForList(LIST + " WHERE LOCATE(?, a.code)>0 OR ?='' ORDER BY v.id DESC LIMIT ? OFFSET ?",
            code, code, size, paging.getOffset());
        return new PageResult<>(rows, page, size, total);
    }

    @Transactional
    public Map<String, Object> register(String apartmentCode, String type, String plate, long actor) {
        String normalized = plate.strip().toUpperCase(Locale.ROOT).replaceAll("[ .-]", "");
        if (!normalized.matches("[A-Z0-9]{5,16}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VEHICLE_PLATE", "Biển số phải có 5–16 chữ cái hoặc chữ số sau khi bỏ dấu cách, chấm và gạch ngang.");
        }
        // The same apartment lock is used by residency changes and billing generation.
        long apartment = jdbc.queryForList("SELECT id FROM apartments WHERE code=? FOR UPDATE",
            Long.class, apartmentCode.strip()).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "APARTMENT_NOT_FOUND", "Không tìm thấy căn hộ."));
        var owner = jdbc.queryForList("""
            SELECT h.id AS household_id,h.head_resident_id
            FROM households h JOIN apartments a ON a.id=h.apartment_id
            JOIN residents r ON r.id=h.head_resident_id
            JOIN resident_effective_status s ON s.resident_id=r.id
            WHERE a.id=? AND a.occupancy_status='OCCUPIED' AND h.ended_on IS NULL
              AND h.started_on<=DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
              AND r.deleted_at IS NULL AND s.effective_status<>'DEPARTURE'
            """, apartment).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.CONFLICT, "VEHICLE_REQUIRES_HEAD", "Căn hộ phải có chủ hộ đang cư trú để đăng ký xe."));
        try {
            jdbc.update("""
                INSERT INTO household_vehicles (household_id, registered_head_id, vehicle_type, plate, registered_by)
                VALUES (?,?,?,?,?)
                """, owner.get("household_id"), owner.get("head_resident_id"), type, normalized, actor);
        } catch (DuplicateKeyException duplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "VEHICLE_PLATE_EXISTS", "Biển số này đã được đăng ký.");
        }
        return jdbc.queryForMap(LIST + " WHERE v.plate=?", normalized);
    }
}
