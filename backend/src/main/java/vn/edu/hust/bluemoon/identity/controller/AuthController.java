package vn.edu.hust.bluemoon.identity.controller;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import org.springframework.http.*;
import org.springframework.security.authentication.*;
import org.springframework.security.core.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.*;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.ApiError;
import vn.edu.hust.bluemoon.identity.dto.LoginRequest;
import vn.edu.hust.bluemoon.identity.dto.AccountDtos.Profile;
import vn.edu.hust.bluemoon.identity.service.AccountService;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final AuthenticationManager authenticationManager;
    private final AccountService accounts;
    private final HttpSessionSecurityContextRepository contexts;
    private final CsrfAuthenticationStrategy csrfStrategy;
    private final ChangeSessionIdAuthenticationStrategy sessionStrategy = new ChangeSessionIdAuthenticationStrategy();

    public AuthController(AuthenticationManager authenticationManager, HttpSessionSecurityContextRepository contexts,
            HttpSessionCsrfTokenRepository csrfTokens, AccountService accounts) {
        this.authenticationManager = authenticationManager;
        this.accounts = accounts;
        this.contexts = contexts;
        this.csrfStrategy = new CsrfAuthenticationStrategy(csrfTokens);
    }

    @GetMapping("/auth/csrf")
    public ResponseEntity<CsrfResponse> csrf(CsrfToken token) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new CsrfResponse(token.getHeaderName(), token.getToken()));
    }

    @PostMapping("/auth/login")
    public Profile login(@Valid @RequestBody LoginRequest input, HttpServletRequest request,
            HttpServletResponse response) {
        if (input.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadCredentialsException("Invalid credentials");
        }
        Authentication auth = authenticationManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(input.login(), input.password()));
        Profile profile = accounts.profile((AccountPrincipal) auth.getPrincipal());
        sessionStrategy.onAuthentication(auth, request, response);
        csrfStrategy.onAuthentication(auth, request, response);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return profile;
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> logout(Authentication auth, HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response, auth);
        return ResponseEntity.noContent().build();
    }

    @ExceptionHandler({BadCredentialsException.class, AccountStatusException.class})
    ResponseEntity<ApiError> invalidCredentials() {
        return ResponseEntity.status(401).body(ApiError.of("INVALID_CREDENTIALS",
            "Tên đăng nhập hoặc mật khẩu không đúng."));
    }

    public record CsrfResponse(String headerName, String token) {}
}
