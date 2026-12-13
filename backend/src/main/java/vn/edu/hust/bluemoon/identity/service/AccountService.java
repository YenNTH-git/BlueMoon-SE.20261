package vn.edu.hust.bluemoon.identity.service;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Objects;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;
import vn.edu.hust.bluemoon.identity.dto.AccountDtos.*;
import vn.edu.hust.bluemoon.identity.entity.Account;
import vn.edu.hust.bluemoon.identity.repository.AccountRepository;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@Service
public class AccountService {
    private static final Pattern EMAIL = Pattern.compile("[^\\s@\\p{Cntrl}]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+");
    private static final Pattern PHONE = Pattern.compile("\\+?[0-9][0-9 ().-]*[0-9]");
    private final JdbcTemplate jdbc;
    private final AccountRepository accounts;
    private final PasswordEncoder encoder;

    public AccountService(AccountRepository accounts, PasswordEncoder encoder, JdbcTemplate jdbc) {
        this.accounts = accounts;
        this.encoder = encoder;
        this.jdbc = jdbc;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResult<View> list(String search, Account.Status status, int page, int size) {
        Specification<Account> filter = (root, query, criteria) -> criteria.equal(root.get("role"), Account.Role.CASHIER);
        if (search != null && !search.isBlank()) {
            String term = "%" + search.strip().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
            filter = filter.and((root, query, criteria) -> criteria.or(
                criteria.like(root.get("login"), term, '!'), criteria.like(root.get("displayName"), term, '!')));
        }
        if (status != null) {
            filter = filter.and((root, query, criteria) -> criteria.equal(root.get("status"), status));
        }
        return PageResult.from(accounts.findAll(filter, PageResult.request(page, size)).map(View::from));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public View create(Create input, AccountPrincipal actor) {
        cashierRole(input.role());
        return createAccount(input, Account.Role.CASHIER, "CREATE_CASHIER", actor);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public View createHouseholdAccount(Create input, AccountPrincipal actor) {
        return createAccount(input, Account.Role.USER, "CREATE_USER", actor);
    }

    private View createAccount(Create input, Account.Role role, String action, AccountPrincipal actor) {
        if (accounts.existsByLogin(input.login())) throw duplicateLogin();
        String hash = encode(input.initialPassword());
        try {
            Account account = accounts.saveAndFlush(new Account(input.login(), displayName(input.displayName()),
                hash, role, actor.id()));
            audit(actor.id(), action, account.id());
            return View.from(account);
        } catch (DataIntegrityViolationException exception) {
            throw duplicateLogin();
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setHouseholdAccountStatus(long id, boolean locked, AccountPrincipal actor) {
        Account account = findLocked(id);
        if (account.role() != Account.Role.USER || account.status() == Account.Status.DELETED) throw missing();
        var status = locked ? Account.Status.LOCKED : Account.Status.ACTIVE;
        if (account.status() != status) {
            account.setStatus(status);
            audit(actor.id(), locked ? "LOCK_USER" : "UNLOCK_USER", id);
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public View detail(long id) {
        Account account = accounts.findById(id).orElseThrow(AccountService::missing);
        requireCashier(account);
        return View.from(account);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public View update(long id, Update input, AccountPrincipal actor) {
        cashierRole(input.role());
        if (input.status() == Account.Status.DELETED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT_STATUS", "Chỉ cập nhật trạng thái khóa hoặc mở khóa.");
        }
        if (input.status() == null && input.displayName() == null) throw emptyUpdate();
        Account account = findCashierLocked(id);
        if (input.displayName() != null) {
            String name = displayName(input.displayName());
            if (!name.equals(account.displayName())) {
                account.rename(name);
                audit(actor.id(), "UPDATE_CASHIER_NAME", id);
            }
        }
        if (input.status() != null && input.status() != account.status()) {
            account.setStatus(input.status());
            audit(actor.id(), input.status() == Account.Status.LOCKED ? "LOCK_CASHIER" : "UNLOCK_CASHIER", id);
        }
        return View.from(account);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void delete(long id, AccountPrincipal actor) {
        findCashierLocked(id).delete(Instant.now());
        audit(actor.id(), "SOFT_DELETE_CASHIER", id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void resetPassword(long id, PasswordReset input, AccountPrincipal actor) {
        Account account = findCashierLocked(id);
        checkConfirmation(input.newPassword(), input.confirmPassword());
        account.changePassword(encode(input.newPassword()));
        audit(actor.id(), "RESET_CASHIER_PASSWORD", id);
    }

    @Transactional(readOnly = true)
    public Profile profile(AccountPrincipal actor) {
        return Profile.from(requireCurrent(accounts.findById(actor.id()).orElseThrow(AccountService::missing), actor));
    }

    @Transactional
    public Profile updateProfile(AccountPrincipal actor, ProfileUpdate input) {
        if (input.displayName() == null && !input.contactProvided()) throw emptyUpdate();
        Account account = requireCurrent(findLocked(actor.id()), actor);
        String name = input.displayName() == null ? account.displayName() : displayName(input.displayName());
        String contact = input.contactProvided() ? contact(input.contact()) : account.contact();
        if (!Objects.equals(account.displayName(), name) || !Objects.equals(account.contact(), contact)) {
            account.rename(name);
            account.setContact(contact);
            audit(actor.id(), "UPDATE_OWN_PROFILE", actor.id());
        }
        return Profile.from(account);
    }

    @Transactional
    public void changePassword(AccountPrincipal actor, PasswordChange input) {
        Account account = requireCurrent(findLocked(actor.id()), actor);
        if (input.currentPassword().getBytes(StandardCharsets.UTF_8).length > 72
                || !encoder.matches(input.currentPassword(), account.passwordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INCORRECT_PASSWORD", "Mật khẩu hiện tại không đúng.");
        }
        checkConfirmation(input.newPassword(), input.confirmPassword());
        if (input.newPassword().equals(input.currentPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_UNCHANGED", "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        account.changePassword(encode(input.newPassword()));
        audit(actor.id(), "CHANGE_OWN_PASSWORD", actor.id());
    }

    private Account requireCurrent(Account account, AccountPrincipal actor) {
        if (!account.isActive() || account.authRevision() != actor.revision()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Bạn cần đăng nhập lại.");
        }
        return account;
    }

    private void requireCashier(Account account) {
        if (account.role() != Account.Role.CASHIER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CASHIER_REQUIRED", "Chỉ được quản lý tài khoản thủ quỹ.");
        }
    }

    private Account findCashierLocked(long id) {
        Account account = findLocked(id);
        requireCashier(account);
        if (account.status() == Account.Status.DELETED) {
            throw new ApiException(HttpStatus.CONFLICT, "ACCOUNT_DELETED", "Tài khoản đã xóa.");
        }
        return account;
    }

    private void cashierRole(Account.Role input) {
        if (input != null && input != Account.Role.CASHIER) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT_ROLE", "Chỉ được cấp tài khoản thủ quỹ.");
        }
    }

    private void checkConfirmation(String password, String confirmation) {
        if (!password.equals(confirmation)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_CONFIRMATION_MISMATCH", "Mật khẩu xác nhận chưa khớp.");
        }
    }

    private Account findLocked(long id) {
        return accounts.lockById(id).orElseThrow(AccountService::missing);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản.");
    }

    private static ApiException emptyUpdate() {
        return new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_ACCOUNT_UPDATE", "Chọn thông tin được phép cập nhật.");
    }

    private static String displayName(String value) {
        String name = value.strip();
        if (name.isBlank() || name.codePoints().anyMatch(Character::isISOControl)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DISPLAY_NAME", "Họ tên phải có nội dung hợp lệ trên một dòng.");
        }
        return name;
    }

    private static String contact(String value) {
        if (value == null || value.isBlank()) return null;
        String contact = value.strip();
        long digits = contact.chars().filter(c -> c >= '0' && c <= '9').count();
        if (!EMAIL.matcher(contact).matches() && !(PHONE.matcher(contact).matches() && digits >= 8 && digits <= 15)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONTACT", "Nhập một địa chỉ email hoặc số điện thoại hợp lệ.");
        }
        return contact;
    }

    private void audit(long actor, String action, long account) {
        jdbc.update("""
            INSERT INTO audit_events(actor_id,recorded_at,action,resource_type,resource_id)
            VALUES (?,CURRENT_TIMESTAMP(6),?,'ACCOUNT',?)
            """, actor, action, account);
    }

    private String encode(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_TOO_LONG", "Mật khẩu tối đa 72 byte UTF-8.");
        }
        return encoder.encode(password);
    }

    private ApiException duplicateLogin() {
        return new ApiException(HttpStatus.CONFLICT, "DUPLICATE_LOGIN", "Tên đăng nhập đã tồn tại.");
    }
}
