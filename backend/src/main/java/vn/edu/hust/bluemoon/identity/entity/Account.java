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
    private Role role;
    @Enumerated(EnumType.STRING)
    private Status status;

    protected Account() {}

    public String login() { return login; }
    public String passwordHash() { return passwordHash; }
    public String displayName() { return displayName; }
    public Role role() { return role; }
    public boolean isActive() { return status == Status.ACTIVE; }
}
