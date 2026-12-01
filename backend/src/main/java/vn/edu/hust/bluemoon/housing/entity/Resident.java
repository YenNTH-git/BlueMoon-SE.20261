package vn.edu.hust.bluemoon.housing.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "residents")
public class Resident {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "household_id")
    private Household household;
    private String fullName;
    private String currentStatus;

    protected Resident() {}

    public Resident(Household household, String fullName) {
        this.household = household;
        this.fullName = fullName;
        this.currentStatus = "RECORDED";
    }

    public void rename(String fullName) { this.fullName = fullName; }
    public Long id() { return id; }
    public Household household() { return household; }
    public String fullName() { return fullName; }
}
