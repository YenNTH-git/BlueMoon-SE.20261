package vn.edu.hust.bluemoon.security;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.edu.hust.bluemoon.identity.repository.AccountRepository;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

final class AccountSessionFilter extends OncePerRequestFilter {
    private final AccountRepository accounts;

    AccountSessionFilter(AccountRepository accounts) {
        this.accounts = accounts;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AccountPrincipal principal) {
            boolean valid = accounts.findById(principal.id())
                .filter(account -> account.isActive() && account.authRevision() == principal.revision())
                .isPresent();
            if (!valid) {
                new SecurityContextLogoutHandler().logout(request, response, auth);
            }
        }
        chain.doFilter(request, response);
    }
}
