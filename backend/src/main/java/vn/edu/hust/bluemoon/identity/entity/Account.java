package vn.edu.hust.bluemoon.identity.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "accounts")
public class Account {
    public enum Role { ADMIN, CASHIER }
    public enum Status { ACTIVE, INACTIVE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String login;
    private String passwordHash;
    private String displayName;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Role role;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Status status;
    private Long createdBy;
    private long authRevision;

    protected Account() {}

    public Account(String login, String displayName, String passwordHash, Role role, Long createdBy) {
        this.login = login;
        this.displayName = displayName;
        this.passwordHash = passwordHash;
        this.role = role;
        this.createdBy = createdBy;
        this.status = Status.ACTIVE;
    }

    public void update(String displayName, Role role, Status status) {
        if (this.role != role || this.status != status) {
            authRevision++;
        }
        this.displayName = displayName;
        this.role = role;
        this.status = status;
    }

    public void changePassword(String hash) {
        passwordHash = hash;
        authRevision++;
    }

    public Long id() { return id; }
    public String login() { return login; }
    public String passwordHash() { return passwordHash; }
    public String displayName() { return displayName; }
    public Role role() { return role; }
    public Status status() { return status; }
    public Long createdBy() { return createdBy; }
    public long authRevision() { return authRevision; }
    public boolean isActive() { return status == Status.ACTIVE; }
}
