package vn.edu.hust.bluemoon.identity.service;

import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;
import vn.edu.hust.bluemoon.identity.entity.Account;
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
            .map(AccountPrincipal::new)
            .orElseThrow(() -> new UsernameNotFoundException("Account unavailable"));
    }

    public static final class AccountPrincipal extends User {
        private final long id;
        private final long revision;
        private final String displayName;
        private final String contact;

        AccountPrincipal(Account account) {
            super(account.login(), account.passwordHash(), account.isActive(), true, true, true,
                AuthorityUtils.createAuthorityList("ROLE_" + account.role().name()));
            id = account.id();
            revision = account.authRevision();
            displayName = account.displayName();
            contact = account.contact();
        }

        public long id() { return id; }
        public long revision() { return revision; }
        public String displayName() { return displayName; }
        public String contact() { return contact; }
    }
}
