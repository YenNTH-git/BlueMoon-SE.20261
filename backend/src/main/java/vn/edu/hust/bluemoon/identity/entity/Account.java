package vn.edu.hust.bluemoon.identity.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "accounts")
public class Account {
    public enum Role { ADMIN, CASHIER, USER }
    public enum Status { ACTIVE, LOCKED, DELETED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String login;
    private String passwordHash;
    private String displayName;
    private String contact;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Role role;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Status status;
    private Long createdBy;
    private long authRevision;
    private Instant deletedAt;

    protected Account() {}

    public Account(String login, String displayName, String passwordHash, Role role, Long createdBy) {
        this.login = login;
        this.displayName = displayName;
        this.passwordHash = passwordHash;
        this.role = role;
        this.createdBy = createdBy;
        this.status = Status.ACTIVE;
    }

    public void setStatus(Status status) {
        if (this.status != status) {
            this.status = status;
            authRevision++;
        }
    }

    public void delete(Instant timestamp) {
        setStatus(Status.DELETED);
        deletedAt = timestamp;
    }

    public void changePassword(String hash) {
        passwordHash = hash;
        authRevision++;
    }

    public void rename(String name) { displayName = name; }
    public void setContact(String value) { contact = value; }

    public Long id() { return id; }
    public String login() { return login; }
    public String passwordHash() { return passwordHash; }
    public String displayName() { return displayName; }
    public String contact() { return contact; }
    public Role role() { return role; }
    public Status status() { return status; }
    public Long createdBy() { return createdBy; }
    public long authRevision() { return authRevision; }
    public boolean isActive() { return status == Status.ACTIVE; }
}
