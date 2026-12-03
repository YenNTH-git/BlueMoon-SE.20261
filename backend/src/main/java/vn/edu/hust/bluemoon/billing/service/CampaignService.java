package vn.edu.hust.bluemoon.billing.service;

import java.sql.Statement;
import java.time.LocalDate;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class CampaignService {
    private static final String VIEW = """
        SELECT CAST(c.id AS CHAR) AS id, CAST(f.id AS CHAR) AS feeTypeId, f.name AS feeName,
          c.title,c.start_on AS startOn,c.end_on AS endOn,c.status
        FROM campaigns c JOIN fee_types f ON f.id=c.fee_type_id
        """;
    private final JdbcTemplate jdbc;

    public CampaignService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> list(int page, int size) {
        var paging = PageResult.request(page, size);
        var rows = jdbc.queryForList(VIEW + " ORDER BY c.id DESC LIMIT ? OFFSET ?", size, paging.getOffset());
        return new PageResult<>(rows, page, size, jdbc.queryForObject("SELECT COUNT(*) FROM campaigns", Long.class));
    }

    @Transactional
    public Map<String,Object> create(long feeTypeId, String title, LocalDate start, LocalDate end, long actor) {
        if (start.getYear() < 1000 || start.getYear() > 9999
                || end != null && (end.getYear() > 9999 || end.isBefore(start))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CAMPAIGN_DATES", "Khoảng ngày của đợt góp không hợp lệ.");
        }
        var fee = jdbc.queryForList("SELECT nature,active FROM fee_types WHERE id=? FOR UPDATE", feeTypeId)
            .stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "FEE_TYPE_NOT_FOUND", "Không tìm thấy loại phí."));
        if (!"VOLUNTARY".equals(fee.get("nature")) || !Boolean.TRUE.equals(fee.get("active"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NOT_VOLUNTARY", "Chọn loại đóng góp tự nguyện đang áp dụng.");
        }
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement("""
                INSERT INTO campaigns(fee_type_id,title,start_on,end_on,status) VALUES (?,?,?,?,'OPEN')
                """, Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, feeTypeId);
            statement.setString(2, title.strip());
            statement.setObject(3, start);
            statement.setObject(4, end);
            return statement;
        }, key);
        long id = Objects.requireNonNull(key.getKey()).longValue();
        audit(actor, "CREATE_CAMPAIGN", id);
        return jdbc.queryForMap(VIEW + " WHERE c.id=?", id);
    }

    @Transactional
    public void close(long id, long actor) {
        var rows = jdbc.queryForList("SELECT status FROM campaigns WHERE id=? FOR UPDATE", String.class, id);
        if (rows.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Không tìm thấy đợt góp.");
        if ("OPEN".equals(rows.get(0))) {
            jdbc.update("UPDATE campaigns SET status='CLOSED' WHERE id=?", id);
            audit(actor, "CLOSE_CAMPAIGN", id);
        }
    }

    private void audit(long actor, String action, long id) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,'CAMPAIGN',?)
            """, actor, action, id);
    }
}
