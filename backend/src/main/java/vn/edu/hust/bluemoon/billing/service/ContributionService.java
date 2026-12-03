package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class ContributionService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;

    public ContributionService(JdbcTemplate jdbc, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(manager);
    }

    public Map<String,Object> household(String apartmentCode) {
        return jdbc.queryForList("""
            SELECT CAST(h.id AS CHAR) AS id, a.code AS apartmentCode
            FROM households h JOIN apartments a ON a.id=h.apartment_id
            WHERE a.code=? AND h.ended_on IS NULL AND h.started_on<=?
            """, apartmentCode.strip(), LocalDate.now(BUSINESS_ZONE)).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "HOUSEHOLD_NOT_FOUND", "Không tìm thấy hộ đang liên kết với căn này."));
    }

    public Result receive(long campaignId, long householdId, BigDecimal amount, UUID operationId, long actor) {
        String operation = operationId.toString();
        String fingerprint = fingerprint(campaignId, householdId, amount);
        try {
            return transaction.execute(status -> {
                var campaign = jdbc.queryForList("SELECT status,start_on FROM campaigns WHERE id=? FOR UPDATE", campaignId)
                    .stream().findFirst().orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Không tìm thấy đợt góp."));
                var replay = existing(operation, fingerprint, actor);
                if (replay != null) return replay;
                LocalDate today = LocalDate.now(BUSINESS_ZONE);
                if (!"OPEN".equals(campaign.get("status")) || ((java.sql.Date) campaign.get("start_on")).toLocalDate().isAfter(today)) {
                    throw new ApiException(HttpStatus.CONFLICT, "CAMPAIGN_NOT_OPEN", "Đợt góp chưa bắt đầu hoặc đã đóng.");
                }
                if (jdbc.queryForList("""
                    SELECT id FROM households WHERE id=? AND started_on<=? AND ended_on IS NULL FOR UPDATE
                    """, Long.class, householdId, today).isEmpty()) {
                    throw new ApiException(HttpStatus.NOT_FOUND, "HOUSEHOLD_NOT_FOUND", "Hộ gia đình không còn hiệu lực.");
                }
                jdbc.update("""
                    INSERT INTO payments(receipt_code,campaign_id,contribution_household_id,amount,
                        received_at,recorded_by,operation_id,request_fingerprint)
                    VALUES (?,?,?,?,CURRENT_TIMESTAMP(6),?,?,?)
                    """, "BM-" + operation, campaignId, householdId, amount, actor, operation, fingerprint);
                var recorded = existing(operation, fingerprint, actor);
                jdbc.update("""
                    INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
                    VALUES (?,CURRENT_TIMESTAMP(6),'RECORD_CONTRIBUTION','PAYMENT',?)
                    """, actor, Long.parseLong(recorded.payment().id()));
                return new Result(recorded.payment(), true);
            });
        } catch (DuplicateKeyException collision) {
            var replay = existing(operation, fingerprint, actor);
            if (replay != null) return replay;
            throw collision;
        }
    }

    private Result existing(String operation, String fingerprint, long actor) {
        return jdbc.query("""
            SELECT id,receipt_code,campaign_id,contribution_household_id,amount,recorded_by,request_fingerprint
            FROM payments WHERE operation_id=?
            """, (rs, index) -> {
                if (rs.getLong("recorded_by") != actor || !fingerprint.equals(rs.getString("request_fingerprint"))) {
                    throw new ApiException(HttpStatus.CONFLICT, "OPERATION_CONFLICT", "Mã thao tác đã dùng cho yêu cầu khác.");
                }
                var payment = new Payment(rs.getString("id"), rs.getString("receipt_code"), rs.getString("campaign_id"),
                    rs.getString("contribution_household_id"), rs.getBigDecimal("amount").toPlainString(), operation);
                return new Result(payment, false);
            }, operation).stream().findFirst().orElse(null);
    }

    private String fingerprint(long campaign, long household, BigDecimal amount) {
        String canonical = "contribution:" + campaign + ":" + household + ":" + amount.toBigIntegerExact();
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    public record Result(Payment payment, boolean created) {}
    public record Payment(String id, String receiptCode, String campaignId, String householdId, String amount, String operationId) {}
}
