package vn.edu.hust.bluemoon.housing.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class ResidencyService {
    public enum Type {
        ARRIVAL, DEPARTURE, TEMP_STAY, TEMP_ABSENCE;
        boolean isTemporary() { return this == TEMP_STAY || this == TEMP_ABSENCE; }
    }

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final JdbcTemplate jdbc;

    public ResidencyService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public Map<String,Object> history(long id, int page, int size) {
        requireResident(id, false);
        var paging = PageResult.request(page, size);
        var events = jdbc.queryForList("""
            SELECT CAST(id AS CHAR) AS id,event_type AS type,start_on AS startOn,end_on AS endOn,
              CAST(recorded_by AS CHAR) AS recordedBy
            FROM residency_events WHERE resident_id=? ORDER BY start_on DESC,id DESC LIMIT ? OFFSET ?
            """, id, size, paging.getOffset());
        var total = jdbc.queryForObject("SELECT COUNT(*) FROM residency_events WHERE resident_id=?", Long.class, id);
        return Map.of("items", events, "page", page, "size", size, "total", total,
            "currentStatus", currentStatus(id, LocalDate.now(BUSINESS_ZONE)));
    }

    @Transactional
    public Map<String,Object> add(long id, Type type, LocalDate start, LocalDate end, long actor) {
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        if (start.getYear() < 1000 || start.isAfter(today) || end != null && (end.getYear() > 9999 || end.isBefore(start))
                || type.isTemporary() != (end != null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESIDENCY_DATES",
                "Ngày hiệu lực phải đến hôm nay. Đợt tạm thời cần ngày kết thúc hợp lệ, sự kiện đến/đi chỉ cần ngày bắt đầu.");
        }
        requireResident(id, true);
        boolean conflict = Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM residency_events WHERE resident_id=?
              AND (start_on>=? OR (end_on IS NOT NULL AND end_on>=?)))
            """, Boolean.class, id, start, start));
        if (conflict) {
            throw new ApiException(HttpStatus.CONFLICT, "RESIDENCY_OVERLAP",
                "Ngày hiệu lực phải sau biến động gần nhất và ngoài đợt tạm thời đã ghi.");
        }
        jdbc.update("""
            INSERT INTO residency_events(resident_id,event_type,start_on,end_on,recorded_at,recorded_by)
            VALUES (?,?,?,?,CURRENT_TIMESTAMP(6),?)
            """, id, type.name(), start, end, actor);
        String currentStatus = currentStatus(id, today);
        jdbc.update("UPDATE residents SET current_status=? WHERE id=?", currentStatus, id);
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),'RECORD_RESIDENCY','RESIDENT',?)
            """, actor, id);
        return Map.of("currentStatus", currentStatus);
    }

    private String currentStatus(long id, LocalDate today) {
        return jdbc.queryForList("""
            SELECT event_type FROM residency_events WHERE resident_id=? AND start_on<=?
              AND (end_on IS NULL OR end_on>=?) ORDER BY start_on DESC,id DESC LIMIT 1
            """, String.class, id, today, today).stream().findFirst().orElse("RECORDED");
    }

    private void requireResident(long id, boolean lock) {
        if (jdbc.queryForList("SELECT id FROM residents WHERE id=?" + (lock ? " FOR UPDATE" : ""), Long.class, id).isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "RESIDENT_NOT_FOUND", "Không tìm thấy nhân khẩu.");
        }
    }
}
