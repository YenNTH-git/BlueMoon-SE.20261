package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.ZoneId;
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
    static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private static final String VIEW = """
        SELECT CAST(c.id AS CHAR) AS id,c.title,c.purpose,c.start_on AS startOn,c.end_on AS endOn,
          c.created_at AS createdAt,c.closed_at AS closedAt,c.status,CAST(c.target AS CHAR) AS target,
          CAST(COALESCE(p.received,0) AS CHAR) AS received,
          CAST(GREATEST(c.target-COALESCE(p.received,0),0) AS CHAR) AS remaining,
          CAST(ROUND(COALESCE(p.received,0)*100/c.target,2) AS CHAR) AS percent,
          COALESCE(p.payments,0) AS paymentCount,
          (c.status='OPEN' AND c.end_on IS NOT NULL AND c.target IS NOT NULL AND c.purpose IS NOT NULL) AS collectible
        FROM campaigns c
        LEFT JOIN (
          SELECT p.campaign_id,SUM(p.amount) AS received,COUNT(*) AS payments
          FROM payments p WHERE p.campaign_id IS NOT NULL AND NOT EXISTS
            (SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id)
          GROUP BY p.campaign_id
        ) p ON p.campaign_id=c.id
        """;
    private final JdbcTemplate jdbc;

    public CampaignService(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Transactional
    public PageResult<Map<String,Object>> list(int page, int size) {
        var paging = PageResult.request(page, size);
        expireCampaigns();
        var rows = jdbc.queryForList(VIEW + " ORDER BY c.id DESC LIMIT ? OFFSET ?", size, paging.getOffset());
        return new PageResult<>(rows, page, size, jdbc.queryForObject("SELECT COUNT(*) FROM campaigns", Long.class));
    }

    @Transactional(readOnly = true)
    public PageResult<Map<String,Object>> openForResidents(int page, int size) {
        var paging = PageResult.request(page, size);
        String active = " WHERE c.status='OPEN' AND c.start_on<=? AND c.end_on>=?";
        var today = LocalDate.now(BUSINESS_ZONE);
        var rows = jdbc.queryForList(VIEW + active + " ORDER BY c.id DESC LIMIT ? OFFSET ?",
            today, today, size, paging.getOffset());
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM campaigns c" + active, Long.class, today, today);
        return new PageResult<>(rows, page, size, total);
    }

    @Transactional
    public Map<String,Object> detail(long id) {
        expireCampaigns();
        return campaign(id);
    }

    @Transactional
    public PageResult<Map<String,Object>> history(long id, int page, int size) {
        var paging = PageResult.request(page, size);
        detail(id);
        var rows = jdbc.queryForList("""
            SELECT CAST(p.id AS CHAR) AS id,p.receipt_code AS receiptCode,p.short_code AS shortCode,CAST(p.amount AS CHAR) AS amount,
              p.received_at AS receivedAt,p.payer_name AS payerName,p.method,
              COALESCE(p.apartment_code_snapshot,a.code) AS apartmentCode,
              COALESCE(p.collector_snapshot,u.display_name) AS operator,
              EXISTS(SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id) AS reversed
            FROM payments p LEFT JOIN households h ON h.id=p.contribution_household_id
            LEFT JOIN apartments a ON a.id=COALESCE(p.apartment_id,h.apartment_id)
            JOIN accounts u ON u.id=p.recorded_by
            WHERE p.campaign_id=? ORDER BY p.received_at DESC,p.id DESC LIMIT ? OFFSET ?
            """, id, size, paging.getOffset());
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM payments WHERE campaign_id=?", Long.class, id);
        return new PageResult<>(rows, page, size, total);
    }

    @Transactional
    public Map<String,Object> create(String title, String purpose, BigDecimal target, LocalDate end, long actor) {
        LocalDate start = LocalDate.now(BUSINESS_ZONE);
        if (end.getYear() > 9999 || end.isBefore(start)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CAMPAIGN_DATES", "Ngày kết thúc không được trước ngày tạo quỹ.");
        }
        var key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement("""
                INSERT INTO campaigns(title,purpose,target,start_on,end_on,status,created_at)
                VALUES (?,?,?,?,?,'OPEN',CURRENT_TIMESTAMP(6))
                """, Statement.RETURN_GENERATED_KEYS);
            statement.setString(1, title.strip());
            statement.setString(2, purpose.strip());
            statement.setBigDecimal(3, target);
            statement.setObject(4, start);
            statement.setObject(5, end);
            return statement;
        }, key);
        long id = Objects.requireNonNull(key.getKey()).longValue();
        audit(actor, "CREATE_CAMPAIGN", id);
        return campaign(id);
    }

    @Transactional
    public void close(long id, long actor) {
        expireCampaigns();
        var rows = jdbc.queryForList("SELECT status FROM campaigns WHERE id=? FOR UPDATE", String.class, id);
        if (rows.isEmpty()) throw missingCampaign();
        if (jdbc.update("""
                UPDATE campaigns SET status='CLOSED',closed_at=CURRENT_TIMESTAMP(6)
                WHERE id=? AND status='OPEN'
                """, id) == 1) {
            audit(actor, "CLOSE_CAMPAIGN", id);
        }
    }

    public void expireCampaigns() {
        jdbc.update("""
            UPDATE campaigns SET status='CLOSED',closed_at=CURRENT_TIMESTAMP(6)
            WHERE status='OPEN' AND end_on<?
            """, LocalDate.now(BUSINESS_ZONE));
    }

    private Map<String,Object> campaign(long id) {
        return jdbc.queryForList(VIEW + " WHERE c.id=?", id)
            .stream().findFirst().orElseThrow(CampaignService::missingCampaign);
    }

    static ApiException missingCampaign() {
        return new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Không tìm thấy quỹ đóng góp.");
    }

    private void audit(long actor, String action, long id) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,'CAMPAIGN',?)
            """, actor, action, id);
    }
}
