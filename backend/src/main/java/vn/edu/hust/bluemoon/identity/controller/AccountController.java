package vn.edu.hust.bluemoon.identity.controller;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.dto.AccountDtos.*;
import vn.edu.hust.bluemoon.identity.entity.Account.Status;
import vn.edu.hust.bluemoon.identity.service.AccountService;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1")
public class AccountController {
    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping("/accounts")
    public PageResult<View> list(@RequestParam(required = false) String search,
            @RequestParam(required = false) Status status, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return accounts.list(search, status, page, size);
    }

    @PostMapping("/accounts")
    @ResponseStatus(HttpStatus.CREATED)
    public View create(@Valid @RequestBody Create input, @AuthenticationPrincipal AccountPrincipal actor) {
        return accounts.create(input, actor);
    }

    @PatchMapping("/accounts/{id}")
    public View update(@PathVariable long id, @Valid @RequestBody Update input) {
        return accounts.update(id, input);
    }

    @DeleteMapping("/accounts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        accounts.delete(id);
    }

    @PostMapping("/accounts/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resetPassword(@PathVariable long id, @Valid @RequestBody PasswordReset input) {
        accounts.resetPassword(id, input);
    }

    @PostMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@Valid @RequestBody PasswordChange input, Authentication auth,
            HttpServletRequest request, HttpServletResponse response) {
        accounts.changePassword((AccountPrincipal) auth.getPrincipal(), input);
        new SecurityContextLogoutHandler().logout(request, response, auth);
    }
}
