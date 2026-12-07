package vn.edu.hust.bluemoon.identity.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
import java.util.List;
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
        Status status,
        @Size(max = 150) String displayName
    ) {
        @JsonAnySetter
        public void rejectUnknown(String field, JsonNode value) {
            throw new IllegalArgumentException("Unsupported account field");
        }
    }

    public static final class ProfileUpdate {
        @Size(max = 150)
        private String displayName;
        @Size(max = 180)
        private String contact;
        private boolean contactProvided;

        @JsonSetter(value = "displayName", nulls = Nulls.FAIL)
        public void setDisplayName(JsonNode value) {
            if (!value.isTextual()) throw new IllegalArgumentException("Expected profile display name text");
            displayName = value.textValue();
        }

        @JsonSetter("contact")
        public void setContact(JsonNode value) {
            if (value != null && !value.isNull() && !value.isTextual()) {
                throw new IllegalArgumentException("Expected profile contact text");
            }
            contactProvided = true;
            contact = value == null ? null : value.textValue();
        }

        @JsonAnySetter
        public void rejectUnknown(String field, JsonNode value) {
            throw new IllegalArgumentException("Unsupported profile field");
        }

        public String displayName() { return displayName; }
        public String contact() { return contact; }
        public boolean contactProvided() { return contactProvided; }
    }

    public record Profile(String accountId, String login, String displayName, String contact,
            Role role, Status status, List<String> authorities) {
        public static Profile from(Account account) {
            return new Profile(account.id().toString(), account.login(), account.displayName(), account.contact(),
                account.role(), account.status(), List.of("ROLE_" + account.role().name()));
        }
    }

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
