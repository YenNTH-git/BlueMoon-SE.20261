package vn.edu.hust.bluemoon.identity.controller;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.util.List;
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
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final AuthenticationManager authenticationManager;
    private final HttpSessionSecurityContextRepository contexts;
    private final CsrfAuthenticationStrategy csrfStrategy;
    private final ChangeSessionIdAuthenticationStrategy sessionStrategy = new ChangeSessionIdAuthenticationStrategy();

    public AuthController(AuthenticationManager authenticationManager, HttpSessionSecurityContextRepository contexts,
            HttpSessionCsrfTokenRepository csrfTokens) {
        this.authenticationManager = authenticationManager;
        this.contexts = contexts;
        this.csrfStrategy = new CsrfAuthenticationStrategy(csrfTokens);
    }

    @GetMapping("/auth/csrf")
    public ResponseEntity<CsrfResponse> csrf(CsrfToken token) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new CsrfResponse(token.getHeaderName(), token.getToken()));
    }

    @PostMapping("/auth/login")
    public SessionResponse login(@Valid @RequestBody LoginRequest input, HttpServletRequest request,
            HttpServletResponse response) {
        if (input.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadCredentialsException("Invalid credentials");
        }
        Authentication auth = authenticationManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(input.login(), input.password()));
        sessionStrategy.onAuthentication(auth, request, response);
        csrfStrategy.onAuthentication(auth, request, response);
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        contexts.saveContext(context, request, response);
        return session(auth);
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Void> logout(Authentication auth, HttpServletRequest request, HttpServletResponse response) {
        new SecurityContextLogoutHandler().logout(request, response, auth);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public SessionResponse session(Authentication auth) {
        AccountPrincipal principal = (AccountPrincipal) auth.getPrincipal();
        return new SessionResponse(Long.toString(principal.id()), auth.getName(), principal.displayName(), principal.contact(),
            auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
    }

    @ExceptionHandler({BadCredentialsException.class, AccountStatusException.class})
    ResponseEntity<ApiError> invalidCredentials() {
        return ResponseEntity.status(401).body(ApiError.of("INVALID_CREDENTIALS",
            "Tên đăng nhập hoặc mật khẩu không đúng."));
    }

    public record SessionResponse(String accountId, String login, String displayName, String contact, List<String> authorities) {}
    public record CsrfResponse(String headerName, String token) {}
}
