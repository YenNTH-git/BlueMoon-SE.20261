package vn.edu.hust.bluemoon.identity.service;

import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class CashierRegistrationService {
    public record Application(@NotBlank @Size(max=150) String fullName,
        @NotBlank @Pattern(regexp="[A-Za-z0-9._-]{3,120}") String login,
        @Size(max=16) @Pattern(regexp="(?:[+]?[0-9][0-9 .()-]*[0-9])?") String phone,
        @Email @Size(max=180) String email, @NotNull @Positive Long buildingId,
        @Size(max=500) String note, @NotBlank @Size(min=8,max=72) String password,
        @NotBlank @Size(max=72) String confirmPassword) {}

    public enum Status { PENDING, APPROVED, REJECTED }
    public enum Decision { APPROVED, REJECTED }
    public record Review(@NotNull Decision decision, @Size(max=500) String reason) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;

    public CashierRegistrationService(JdbcTemplate jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    @Transactional(readOnly=true)
    public List<Map<String,Object>> buildings() {
        return jdbc.queryForList("SELECT CAST(id AS CHAR) AS id,code,name FROM buildings WHERE active=TRUE ORDER BY code");
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void submit(Application input) {
        var name = input.fullName().strip();
        var phone = optional(input.phone());
        var email = optional(input.email());
        if (name.isEmpty() || name.codePoints().anyMatch(Character::isISOControl)) {
            throw bad("INVALID_DISPLAY_NAME", "Họ tên phải có nội dung hợp lệ trên một dòng.");
        }
        if (phone == null && email == null) throw bad("CONTACT_REQUIRED", "Nhập số điện thoại hoặc email.");
        if (phone != null && phone.chars().filter(Character::isDigit).count() < 9) {
            throw bad("INVALID_PHONE", "Điện thoại cần ít nhất 9 chữ số.");
        }
        if (!input.password().equals(input.confirmPassword())) {
            throw bad("PASSWORD_CONFIRMATION_MISMATCH", "Mật khẩu xác nhận chưa khớp.");
        }
        if (input.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw bad("PASSWORD_TOO_LONG", "Mật khẩu tối đa 72 byte UTF-8.");
        }
        if (Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM accounts WHERE login=?) OR
                   EXISTS(SELECT 1 FROM cashier_registration_requests WHERE pending_login=?)
            """, Boolean.class, input.login(), input.login()))) {
            throw loginUnavailable();
        }
        if (!Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM buildings WHERE id=? AND active=TRUE)
            """, Boolean.class, input.buildingId()))) {
            throw bad("REGISTRATION_BUILDING_INACTIVE", "Chọn một tòa đang hoạt động.");
        }
        try {
            jdbc.update("""
                INSERT INTO cashier_registration_requests
                  (full_name,requested_login,phone,email,requested_building_id,note,pending_password_hash)
                VALUES (?,?,?,?,?,?,?)
                """, name, input.login(), phone, email, input.buildingId(), optional(input.note()),
                encoder.encode(input.password()));
        } catch (DataAccessException exception) {
            throw registrationFailure(exception);
        }
    }

    @Transactional(readOnly=true)
    public PageResult<Map<String,Object>> list(Status status, int page, int size) {
        var paging = PageResult.request(page, size);
        String filter = status == null ? "" : " WHERE r.status=?";
        var args = new ArrayList<>();
        if (status != null) args.add(status.name());
        long total = jdbc.queryForObject("SELECT COUNT(*) FROM cashier_registration_requests r" + filter,
            Long.class, args.toArray());
        args.add(size);
        args.add(paging.getOffset());
        var rows = jdbc.queryForList("""
            SELECT CAST(r.id AS CHAR) AS id,r.full_name AS fullName,r.requested_login AS login,r.phone,r.email,
                b.name AS buildingName,r.note,r.status,r.rejection_reason AS reason,
                r.submitted_at AS submittedAt,r.reviewed_at AS reviewedAt,
                r.pending_password_hash IS NOT NULL AS hasPassword
            FROM cashier_registration_requests r JOIN buildings b ON b.id=r.requested_building_id
            """ + filter + " ORDER BY (r.status='PENDING') DESC,r.id DESC LIMIT ? OFFSET ?", args.toArray());
        return new PageResult<>(rows, page, size, total);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public void review(long id, Review input, long reviewer) {
        var request = jdbc.queryForList("SELECT status FROM cashier_registration_requests WHERE id=? FOR UPDATE",
            String.class, id);
        if (request.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "REGISTRATION_NOT_FOUND", "Không tìm thấy yêu cầu đăng ký.");
        }
        if (!"PENDING".equals(request.get(0))) {
            throw conflict("REGISTRATION_ALREADY_REVIEWED", "Yêu cầu đã được xử lý.");
        }
        try {
            if (input.decision() == Decision.APPROVED) {
                int updated = jdbc.update("""
                    UPDATE cashier_registration_requests
                    SET status='APPROVED',reviewed_by=?,approved_password_hash=pending_password_hash,pending_password_hash=NULL
                    WHERE id=? AND pending_password_hash IS NOT NULL
                    """, reviewer, id);
                if (updated == 0) {
                    throw conflict("REGISTRATION_PASSWORD_MISSING",
                        "Yêu cầu cũ chưa có mật khẩu. Từ chối yêu cầu này và đề nghị người đăng ký gửi lại.");
                }
            } else {
                String reason = optional(input.reason());
                if (reason == null) throw bad("REGISTRATION_REASON_REQUIRED", "Nhập lý do từ chối.");
                jdbc.update("""
                    UPDATE cashier_registration_requests
                    SET status='REJECTED',reviewed_by=?,rejection_reason=?,pending_password_hash=NULL
                    WHERE id=?
                    """, reviewer, reason, id);
            }
        } catch (DataAccessException exception) {
            throw registrationFailure(exception);
        }
    }

    private static RuntimeException registrationFailure(DataAccessException exception) {
        var cause = exception.getMostSpecificCause();
        String detail = cause.getMessage() == null ? "" : cause.getMessage();
        if (exception instanceof DuplicateKeyException || detail.contains("REGISTRATION_LOGIN_TAKEN")) {
            return loginUnavailable();
        }
        if (detail.contains("REGISTRATION_BUILDING_INACTIVE")) {
            return conflict("REGISTRATION_BUILDING_INACTIVE", "Tòa trong yêu cầu đã ngừng hoạt động.");
        }
        if (detail.contains("REGISTRATION_SELF_REVIEW")) {
            return new ApiException(HttpStatus.FORBIDDEN, "REGISTRATION_SELF_REVIEW", "Yêu cầu phải do Admin khác xét duyệt.");
        }
        return exception;
    }

    private static String optional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static ApiException loginUnavailable() {
        return conflict("REGISTRATION_LOGIN_UNAVAILABLE", "Tên đăng nhập đã được dùng hoặc đang chờ duyệt.");
    }

    private static ApiException bad(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }

    private static ApiException conflict(String code, String message) {
        return new ApiException(HttpStatus.CONFLICT, code, message);
    }
}
