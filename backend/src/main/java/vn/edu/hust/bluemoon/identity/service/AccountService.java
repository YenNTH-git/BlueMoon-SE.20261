package vn.edu.hust.bluemoon.identity.service;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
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
    private final AccountRepository accounts;
    private final PasswordEncoder encoder;

    public AccountService(AccountRepository accounts, PasswordEncoder encoder) {
        this.accounts = accounts;
        this.encoder = encoder;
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
        if (accounts.existsByLogin(input.login())) throw duplicateLogin();
        String hash = encode(input.initialPassword());
        try {
            return View.from(accounts.saveAndFlush(new Account(input.login(), input.displayName().strip(),
                hash, Account.Role.CASHIER, actor.id())));
        } catch (DataIntegrityViolationException exception) {
            throw duplicateLogin();
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public View update(long id, Update input) {
        cashierRole(input.role());
        if (input.status() == Account.Status.DELETED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT_STATUS", "Chỉ cập nhật trạng thái khóa hoặc mở khóa.");
        }
        Account account = findCashierLocked(id);
        account.setStatus(input.status());
        return View.from(account);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void delete(long id) {
        findCashierLocked(id).delete(Instant.now());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void resetPassword(long id, PasswordReset input) {
        Account account = findCashierLocked(id);
        checkConfirmation(input.newPassword(), input.confirmPassword());
        account.changePassword(encode(input.newPassword()));
    }

    @Transactional
    public void changePassword(AccountPrincipal actor, PasswordChange input) {
        Account account = findLocked(actor.id());
        if (!account.isActive() || account.authRevision() != actor.revision()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Bạn cần đăng nhập lại.");
        }
        if (input.currentPassword().getBytes(StandardCharsets.UTF_8).length > 72
                || !encoder.matches(input.currentPassword(), account.passwordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INCORRECT_PASSWORD", "Mật khẩu hiện tại không đúng.");
        }
        checkConfirmation(input.newPassword(), input.confirmPassword());
        if (input.newPassword().equals(input.currentPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PASSWORD_UNCHANGED", "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        account.changePassword(encode(input.newPassword()));
    }

    private Account findCashierLocked(long id) {
        Account account = findLocked(id);
        if (account.role() != Account.Role.CASHIER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CASHIER_REQUIRED", "Chỉ được quản lý tài khoản thủ quỹ.");
        }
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
        return accounts.lockById(id).orElseThrow(() ->
            new ApiException(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản."));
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
