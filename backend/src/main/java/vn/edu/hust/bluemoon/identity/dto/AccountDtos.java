package vn.edu.hust.bluemoon.identity.dto;

import jakarta.validation.constraints.*;
import vn.edu.hust.bluemoon.identity.entity.Account;
import vn.edu.hust.bluemoon.identity.entity.Account.Role;
import vn.edu.hust.bluemoon.identity.entity.Account.Status;

public final class AccountDtos {
    private AccountDtos() {}

    public record Create(
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,120}") String login,
        @NotBlank @Size(max = 150) String displayName,
        Role role,
        @NotBlank @Size(min = 8, max = 72) String initialPassword
    ) {}

    public record Update(
        Role role,
        @NotNull Status status
    ) {}

    public record PasswordChange(
        @NotBlank @Size(max = 256) String currentPassword,
        @NotBlank @Size(min = 8, max = 72) String newPassword,
        @NotBlank @Size(max = 72) String confirmPassword
    ) {}

    public record PasswordReset(
        @NotBlank @Size(min = 8, max = 72) String newPassword,
        @NotBlank @Size(max = 72) String confirmPassword
    ) {}

    public record View(String id, String login, String displayName, Role role, Status status, String createdBy) {
        public static View from(Account account) {
            return new View(account.id().toString(), account.login(), account.displayName(), account.role(),
                account.status(), account.createdBy() == null ? null : account.createdBy().toString());
        }
    }
}
