package vn.edu.hust.bluemoon.identity.service;

import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;
import vn.edu.hust.bluemoon.identity.repository.AccountRepository;

@Service
public class AccountDetailsService implements UserDetailsService {
    private final AccountRepository accounts;

    public AccountDetailsService(AccountRepository accounts) {
        this.accounts = accounts;
    }

    @Override
    public UserDetails loadUserByUsername(String login) {
        return accounts.findByLogin(login)
            .map(account -> User.withUsername(account.login())
                .password(account.passwordHash())
                .disabled(!account.isActive())
                .roles(account.role().name())
                .build())
            .orElseThrow(() -> new UsernameNotFoundException("Account unavailable"));
    }
}
