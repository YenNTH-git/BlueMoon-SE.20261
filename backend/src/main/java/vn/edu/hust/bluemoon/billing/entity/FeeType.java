package vn.edu.hust.bluemoon.billing.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "fee_types")
public class FeeType {
    public enum Nature { MANDATORY, VOLUNTARY }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String name;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Nature nature;
    private boolean active;

    protected FeeType() {}

    public FeeType(String code, String name, Nature nature) {
        this.code = code;
        update(name, nature, true);
    }

    public void update(String name, Nature nature, boolean active) {
        this.name = name;
        this.nature = nature;
        this.active = active;
    }

    public Long id() { return id; }
    public String code() { return code; }
    public String name() { return name; }
    public Nature nature() { return nature; }
    public boolean active() { return active; }
}
