package vn.edu.hust.bluemoon.identity.service;

import java.nio.charset.StandardCharsets;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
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

    public PageResult<View> list(int page, int size) {
        return PageResult.from(accounts.findAll(PageResult.request(page, size)).map(View::from));
    }

    @Transactional
    public View create(Create input, AccountPrincipal actor) {
        String hash = encode(input.initialPassword());
        if (accounts.existsByLogin(input.login())) throw duplicateLogin();
        try {
            return View.from(accounts.saveAndFlush(new Account(input.login(), input.displayName().strip(),
                hash, input.role(), actor.id())));
        } catch (DataIntegrityViolationException exception) {
            throw duplicateLogin();
        }
    }

    @Transactional
    public View update(long id, Update input, AccountPrincipal actor) {
        Account account = findLocked(id);
        if (id == actor.id() && (account.role() != input.role() || account.status() != input.status())) {
            throw new ApiException(HttpStatus.CONFLICT, "SELF_ACCESS_CHANGE", "Bạn không thể tự đổi quyền hoặc trạng thái.");
        }
        account.update(input.displayName().strip(), input.role(), input.status());
        return View.from(account);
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
        account.changePassword(encode(input.newPassword()));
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
