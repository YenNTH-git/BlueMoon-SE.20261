package vn.edu.hust.bluemoon.residentportal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.billing.service.CampaignService;
import vn.edu.hust.bluemoon.billing.service.MandatoryCollectionService;
import vn.edu.hust.bluemoon.billing.service.TransactionHistoryService;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.ResidentInput;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.service.HouseholdService;
import vn.edu.hust.bluemoon.identity.dto.AccountDtos.Create;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;
import vn.edu.hust.bluemoon.identity.service.AccountService;

@Service
@Transactional(readOnly = true)
public class ResidentPortalService {
    private static final String CURRENT_HEAD = """
        JOIN households h ON h.apartment_id=a.id AND h.ended_on IS NULL
          AND h.started_on<=DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR)
        JOIN residents r ON r.id=h.head_resident_id AND r.household_id=h.id
          AND r.household_role='HEAD' AND r.deleted_at IS NULL
        JOIN resident_effective_status s ON s.resident_id=r.id AND s.effective_status<>'DEPARTURE'
        """;
    private static final String REQUEST_SCOPE = """
        JOIN resident_portal_accounts link ON link.account_id=req.account_id
        JOIN apartments a ON a.id=link.apartment_id
        """;
    private static final String MEMBER_ROWS = """
        SELECT CAST(req.id AS CHAR) AS id,a.code AS apartmentCode,req.full_name AS fullName,req.phone,
          req.household_role AS role,req.residency_type AS residencyType,req.status,
          req.submitted_at AS submittedAt,req.reviewed_at AS reviewedAt
        FROM resident_member_requests req
        """ + REQUEST_SCOPE;
    private static final String FEEDBACK_ROWS = """
        SELECT CAST(req.id AS CHAR) AS id,a.code AS apartmentCode,req.content,req.status,
          req.submitted_at AS submittedAt,req.reviewed_at AS reviewedAt
        FROM resident_feedback req
        """ + REQUEST_SCOPE;

    public enum MemberRole { MEMBER, TENANT }
    public enum Decision { APPROVED, REJECTED }
    public enum RequestStatus { PENDING, APPROVED, REJECTED }
    public record MemberInput(@NotBlank @Size(min=3,max=150) String fullName,
        @NotBlank @Size(min=9,max=16) @Pattern(regexp="[+]?[0-9][0-9 .()-]*[0-9]") String phone,
        @NotNull MemberRole role, @NotNull ResidencyType residencyType) {}
    public record FeedbackInput(@NotBlank @Size(max=2000) String content) {}
    public record ReviewInput(@NotNull Decision decision) {}
    public record ProvisionInput(@NotBlank @Size(max=32) String apartmentCode, @NotNull @Valid Create account) {}
    public record LockInput(@NotNull Boolean locked) {}
    private record Scope(long apartment, long household, long head, String code) {}

    private final JdbcTemplate jdbc;
    private final AccountService accounts;
    private final HouseholdService households;
    private final MandatoryCollectionService charges;
    private final TransactionHistoryService transactions;
    private final CampaignService campaigns;

    public ResidentPortalService(JdbcTemplate jdbc, AccountService accounts, HouseholdService households,
            MandatoryCollectionService charges, TransactionHistoryService transactions, CampaignService campaigns) {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.households = households;
        this.charges = charges;
        this.transactions = transactions;
        this.campaigns = campaigns;
    }

    public Map<String,Object> home(long actor) {
        var scope = requireScope(actor);
        var apartment = jdbc.queryForMap("""
            SELECT a.code,a.tower,a.floor,a.area_m2 AS areaM2,a.occupancy_status AS status,h.label AS householdLabel
            FROM apartments a JOIN households h ON h.id=? WHERE a.id=?
            """, scope.household(), scope.apartment());
        apartment.put("members", jdbc.queryForList("""
            SELECT CAST(r.id AS CHAR) AS id,r.full_name AS fullName,r.household_role AS role,
              r.residency_type AS residencyType,r.verification_status AS verificationStatus,
              s.effective_status AS currentStatus
            FROM residents r JOIN resident_effective_status s ON s.resident_id=r.id
            WHERE r.household_id=? AND r.deleted_at IS NULL
            ORDER BY (r.household_role='HEAD') DESC,r.id
            """, scope.household()));
        return apartment;
    }

    public MandatoryCollectionService.ChargePage charges(long actor, YearMonth month, int page, int size) {
        return charges.list(null, month, null, null, requireScope(actor).household(), page, size);
    }

    public MandatoryCollectionService.Charge charge(long actor, long id) {
        return charges.detailForHousehold(id, requireScope(actor).household());
    }

    public PageResult<TransactionHistoryService.PaymentRow> transactions(long actor, int page, int size) {
        return transactions.listForHousehold(requireScope(actor).household(), page, size);
    }

    public PageResult<Map<String,Object>> campaigns(long actor, int page, int size) {
        requireScope(actor);
        return campaigns.openForResidents(page, size);
    }

    public PageResult<Map<String,Object>> memberRequests(long actor, int page, int size) {
        requireScope(actor);
        return queryPage(MEMBER_ROWS + " WHERE req.account_id=?", "req.id DESC", page, size, actor);
    }

    public PageResult<Map<String,Object>> feedback(long actor, int page, int size) {
        requireScope(actor);
        return queryPage(FEEDBACK_ROWS + " WHERE req.account_id=?", "req.id DESC", page, size, actor);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void submitMember(long actor, MemberInput input) {
        lockScope(actor);
        String name = input.fullName().strip();
        if (name.length()<3 || input.phone().chars().filter(Character::isDigit).count()<9) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MEMBER", "Nhập họ tên ít nhất 3 ký tự và điện thoại có ít nhất 9 chữ số.");
        }
        jdbc.update("""
            INSERT INTO resident_member_requests(account_id,full_name,phone,household_role,residency_type)
            VALUES (?,?,?,?,?)
            """, actor, name, input.phone(), input.role().name(), input.residencyType().name());
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void submitFeedback(long actor, FeedbackInput input) {
        lockScope(actor);
        jdbc.update("INSERT INTO resident_feedback(account_id,content) VALUES (?,?)", actor, input.content().strip());
    }

    public PageResult<Map<String,Object>> memberQueue(RequestStatus status, int page, int size) {
        return reviewQueue(MEMBER_ROWS, status, page, size);
    }

    public PageResult<Map<String,Object>> feedbackQueue(RequestStatus status, int page, int size) {
        return reviewQueue(FEEDBACK_ROWS, status, page, size);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void reviewMember(long id, Decision decision, long actor) {
        var request = jdbc.queryForList("SELECT * FROM resident_member_requests WHERE id=? FOR UPDATE", id);
        if (request.isEmpty()) throw missingRequest();
        var row = request.get(0);
        if (!"PENDING".equals(row.get("status"))) throw alreadyReviewed();
        Long residentId = null;
        if (decision == Decision.APPROVED) {
            var scope = lockScope(((Number) row.get("account_id")).longValue());
            var input = new ResidentInput(scope.code(), (String) row.get("full_name"), (String) row.get("phone"),
                HouseholdRole.valueOf((String) row.get("household_role")),
                ResidencyType.valueOf((String) row.get("residency_type")), null, null);
            var resident = households.addResident(input, actor);
            residentId = Long.valueOf(resident.id());
            households.verify(residentId, actor);
        }
        jdbc.update("""
            UPDATE resident_member_requests SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP(6),resident_id=?
            WHERE id=?
            """, decision.name(), actor, residentId, id);
    }

    @Transactional
    public void reviewFeedback(long id, Decision decision, long actor) {
        int updated = jdbc.update("""
            UPDATE resident_feedback SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP(6)
            WHERE id=? AND status='PENDING'
            """, decision.name(), actor, id);
        if (updated == 0) {
            if (jdbc.queryForList("SELECT id FROM resident_feedback WHERE id=?", id).isEmpty()) throw missingRequest();
            throw alreadyReviewed();
        }
    }

    public PageResult<Map<String,Object>> householdAccounts(int page, int size) {
        return queryPage("""
            SELECT CAST(u.id AS CHAR) AS id,a.code AS apartmentCode,u.login,u.display_name AS displayName,u.status
            FROM resident_portal_accounts link JOIN apartments a ON a.id=link.apartment_id
            JOIN accounts u ON u.id=link.account_id
            """, "a.code", page, size);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void provision(ProvisionInput input, AccountPrincipal actor) {
        String code = input.apartmentCode().strip();
        var apartment = jdbc.queryForList("SELECT id FROM apartments WHERE code=? FOR UPDATE", Long.class, code);
        if (apartment.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "APARTMENT_NOT_FOUND", "Không tìm thấy căn hộ.");
        }
        var heads = jdbc.query("""
            SELECT a.id,h.id,r.id,a.code FROM apartments a
            """ + CURRENT_HEAD + " WHERE a.id=? AND a.occupancy_status='OCCUPIED'", this::mapScope, apartment.get(0));
        if (heads.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "HEAD_REQUIRED", "Căn cần có chủ hộ đang cư trú.");
        }
        var scope = heads.get(0);
        if (!jdbc.queryForList("SELECT account_id FROM resident_portal_accounts WHERE apartment_id=?", scope.apartment()).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "HOUSEHOLD_ACCOUNT_EXISTS", "Căn đã có tài khoản chủ hộ.");
        }
        var account = accounts.createHouseholdAccount(input.account(), actor);
        jdbc.update("""
            INSERT INTO resident_portal_accounts(account_id,apartment_id,household_id,head_resident_id)
            VALUES (?,?,?,?)
            """, Long.valueOf(account.id()), scope.apartment(), scope.household(), scope.head());
    }

    private Scope lockScope(long actor) {
        jdbc.queryForList("""
            SELECT a.id FROM resident_portal_accounts link JOIN apartments a ON a.id=link.apartment_id
            WHERE link.account_id=? FOR UPDATE OF a
            """, actor);
        return requireScope(actor);
    }

    private Scope requireScope(long account) {
        return jdbc.query("""
            SELECT a.id,h.id,r.id,a.code FROM resident_portal_accounts link
            JOIN apartments a ON a.id=link.apartment_id
            """ + CURRENT_HEAD + """
            WHERE link.account_id=? AND link.household_id=h.id AND link.head_resident_id=r.id
              AND a.occupancy_status='OCCUPIED'
            """, this::mapScope, account).stream().findFirst().orElseThrow(() ->
                new ApiException(HttpStatus.FORBIDDEN, "HOUSEHOLD_SCOPE_UNAVAILABLE", "Tài khoản không có hộ hiện hành để truy cập."));
    }

    private Scope mapScope(java.sql.ResultSet rs, int index) throws java.sql.SQLException {
        return new Scope(rs.getLong(1), rs.getLong(2), rs.getLong(3), rs.getString(4));
    }

    private PageResult<Map<String,Object>> reviewQueue(String sql, RequestStatus status, int page, int size) {
        String order = "(req.status='PENDING') DESC,req.id DESC";
        return status == null ? queryPage(sql, order, page, size)
            : queryPage(sql + " WHERE req.status=?", order, page, size, status.name());
    }

    private PageResult<Map<String,Object>> queryPage(String sql, String order, int page, int size, Object... filter) {
        var paging = PageResult.request(page, size);
        var args = new ArrayList<>(Arrays.asList(filter));
        args.add(size);
        args.add(paging.getOffset());
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM (" + sql + ") results", Long.class, filter);
        var rows = jdbc.queryForList(sql + " ORDER BY " + order + " LIMIT ? OFFSET ?", args.toArray());
        return new PageResult<>(rows, page, size, total);
    }

    private ApiException missingRequest() {
        return new ApiException(HttpStatus.NOT_FOUND, "REQUEST_NOT_FOUND", "Không tìm thấy yêu cầu.");
    }

    private ApiException alreadyReviewed() {
        return new ApiException(HttpStatus.CONFLICT, "REQUEST_ALREADY_REVIEWED", "Yêu cầu đã được xử lý.");
    }
}
