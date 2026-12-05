package vn.edu.hust.bluemoon.billing.service;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import vn.edu.hust.bluemoon.billing.dto.PaymentInput;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class ContributionService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;

    public ContributionService(JdbcTemplate jdbc, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.transaction = new TransactionTemplate(manager);
    }

    public Map<String,Object> household(String apartmentCode) {
        return jdbc.queryForList("""
            SELECT CAST(a.id AS CHAR) AS id,CAST(a.id AS CHAR) AS apartmentId,a.code AS apartmentCode,
              head.full_name AS headName
            FROM apartments a LEFT JOIN households h ON h.apartment_id=a.id AND h.ended_on IS NULL
            LEFT JOIN residents head ON head.id=h.head_resident_id AND head.deleted_at IS NULL
            WHERE a.code=?
            """, apartmentCode.strip()).stream().findFirst().orElseThrow(ContributionService::missingApartment);
    }

    public Result receive(long campaignId, long apartmentId, PaymentInput input, UUID operationId, long actor) {
        String operation = operationId.toString();
        String fingerprint = input.fingerprint("contribution:" + campaignId + ":" + apartmentId);
        try {
            Result result = transaction.execute(status -> record(campaignId, apartmentId, input, actor, operation, fingerprint));
            if (result == null) throw closedCampaign();
            return result;
        } catch (DuplicateKeyException collision) {
            var replay = existing(operation, fingerprint, actor);
            if (replay != null) return replay;
            throw collision;
        }
    }

    private Result record(long campaignId, long apartmentId, PaymentInput input, long actor, String operation,
            String fingerprint) {
        var campaign = jdbc.query("""
            SELECT title,status,start_on,end_on,target,purpose FROM campaigns WHERE id=? FOR UPDATE
            """, (rs, index) -> new Target(rs.getString("title"), rs.getString("status"),
                rs.getObject("start_on", LocalDate.class), rs.getObject("end_on", LocalDate.class),
                rs.getBigDecimal("target") != null && rs.getString("purpose") != null), campaignId)
            .stream().findFirst().orElseThrow(CampaignService::missingCampaign);
        String collector = jdbc.queryForList("""
            SELECT display_name FROM accounts WHERE id=? AND role='CASHIER' AND status='ACTIVE' FOR SHARE
            """, String.class, actor).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.FORBIDDEN, "CASHIER_REQUIRED", "Chỉ thủ quỹ đang hoạt động được ghi thu."));
        var replay = existing(operation, fingerprint, actor);
        if (replay != null) return replay;
        if (!"OPEN".equals(campaign.status())) throw closedCampaign();
        if (closeIfExpired(campaignId, campaign)) return null;
        if (!campaign.configured() || campaign.endOn() == null) {
            throw new ApiException(HttpStatus.CONFLICT, "CAMPAIGN_METADATA_MISSING",
                "Quỹ cũ thiếu mục đích, mục tiêu hoặc ngày kết thúc nên chưa thể nhận góp.");
        }
        var code = jdbc.queryForList("SELECT code FROM apartments WHERE id=? FOR SHARE", String.class, apartmentId)
            .stream().findFirst().orElseThrow(ContributionService::missingApartment);
        if (closeIfExpired(campaignId, campaign)) return null;
        if (campaign.startOn().isAfter(LocalDate.now(CampaignService.BUSINESS_ZONE))) throw closedCampaign();
        jdbc.update("""
            INSERT INTO payments(receipt_code,campaign_id,apartment_id,amount,received_at,recorded_by,
                operation_id,request_fingerprint,payer_name,method,note,content_snapshot,apartment_code_snapshot,collector_snapshot)
            VALUES (?,?,?,?,CURRENT_TIMESTAMP(6),?,?,?,?,?,?,?,?,?)
            """, "BM-" + operation, campaignId, apartmentId, input.amount(), actor, operation, fingerprint,
            input.payerName(), input.method().name(), input.note(), campaign.title(), code, collector);
        var stored = existing(operation, fingerprint, actor);
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),'RECORD_CONTRIBUTION','PAYMENT',?)
            """, actor, Long.parseLong(stored.payment().id()));
        return new Result(stored.payment(), true);
    }

    private boolean closeIfExpired(long campaignId, Target campaign) {
        if (campaign.endOn() == null || !campaign.endOn().isBefore(LocalDate.now(CampaignService.BUSINESS_ZONE))) {
            return false;
        }
        jdbc.update("""
            UPDATE campaigns SET status='CLOSED',closed_at=CURRENT_TIMESTAMP(6) WHERE id=? AND status='OPEN'
            """, campaignId);
        return true;
    }

    private Result existing(String operation, String fingerprint, long actor) {
        return jdbc.query("""
            SELECT id,receipt_code,campaign_id,apartment_id,amount,recorded_by,request_fingerprint
            FROM payments WHERE operation_id=?
            """, (rs, index) -> {
                if (rs.getLong("recorded_by") != actor || !fingerprint.equals(rs.getString("request_fingerprint"))) {
                    throw new ApiException(HttpStatus.CONFLICT, "OPERATION_CONFLICT", "Mã thao tác đã dùng cho yêu cầu khác.");
                }
                var payment = new Payment(rs.getString("id"), rs.getString("receipt_code"), rs.getString("campaign_id"),
                    rs.getString("apartment_id"), rs.getBigDecimal("amount").toPlainString(), operation);
                return new Result(payment, false);
            }, operation).stream().findFirst().orElse(null);
    }

    private static ApiException closedCampaign() {
        return new ApiException(HttpStatus.CONFLICT, "CAMPAIGN_NOT_OPEN", "Quỹ chưa mở, đã đóng hoặc đã hết ngày nhận góp.");
    }

    private static ApiException missingApartment() {
        return new ApiException(HttpStatus.NOT_FOUND, "APARTMENT_NOT_FOUND", "Không tìm thấy căn hộ.");
    }

    private record Target(String title, String status, LocalDate startOn, LocalDate endOn, boolean configured) {}
    public record Result(Payment payment, boolean created) {}
    public record Payment(String id, String receiptCode, String campaignId, String apartmentId, String amount,
            String operationId) {}
}
