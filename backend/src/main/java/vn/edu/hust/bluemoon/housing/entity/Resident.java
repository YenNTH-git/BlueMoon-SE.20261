package vn.edu.hust.bluemoon.housing.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "residents")
public class Resident {
    public enum HouseholdRole { HEAD, MEMBER, TENANT }
    public enum ResidencyType { PERMANENT, TEMPORARY }
    public enum Verification { PENDING, VERIFIED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "household_id")
    private Household household;
    private String fullName;
    private String residentCode;
    private String phone;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(16)")
    private HouseholdRole householdRole;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(16)")
    private ResidencyType residencyType;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(16)")
    private Verification verificationStatus;
    private Instant deletedAt;
    private String currentStatus;

    protected Resident() {}

    public Resident(Household household, String fullName, String phone, HouseholdRole role, ResidencyType type) {
        this.household = household;
        this.fullName = fullName;
        this.phone = phone;
        this.householdRole = role;
        this.residencyType = type;
        this.verificationStatus = Verification.PENDING;
        this.residentCode = "NK-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(java.util.Locale.ROOT);
        this.currentStatus = "RECORDED";
    }

    public void verify() { verificationStatus = Verification.VERIFIED; }
    public void delete(Instant timestamp) { deletedAt = timestamp; }
    public Long id() { return id; }
    public Household household() { return household; }
    public String fullName() { return fullName; }
    public String residentCode() { return residentCode; }
    public String phone() { return phone; }
    public HouseholdRole role() { return householdRole; }
    public ResidencyType residencyType() { return residencyType; }
    public Verification verificationStatus() { return verificationStatus; }
}
