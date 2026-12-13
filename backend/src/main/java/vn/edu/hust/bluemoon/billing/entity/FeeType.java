package vn.edu.hust.bluemoon.billing.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "fee_types")
public class FeeType {
    public enum Nature { MANDATORY, VOLUNTARY }
    public enum CalculationType {
        AREA, FLAT, UNCONFIGURED, PARKING_CAR, PARKING_MOTORBIKE, UTILITY_MANUAL;

        public boolean parking() {
            return this == PARKING_CAR || this == PARKING_MOTORBIKE;
        }
    }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String name;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)")
    private Nature nature;
    private boolean active;
    @Column(length = 500)
    private String description;
    @Column(length = 40)
    private String unit;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(24)", nullable = false)
    private CalculationType calculationType;

    protected FeeType() {}

    public FeeType(String code, String name, String description, String unit, CalculationType calculationType) {
        this.code = code;
        this.nature = Nature.MANDATORY;
        this.active = true;
        update(name, description, unit, calculationType, true);
    }

    public void update(String name, String description, String unit, CalculationType calculationType, boolean active) {
        this.name = name;
        this.description = description;
        this.unit = unit;
        this.calculationType = calculationType;
        this.active = active;
    }

    public Long id() { return id; }
    public String code() { return code; }
    public String name() { return name; }
    public Nature nature() { return nature; }
    public boolean active() { return active; }
    public String description() { return description; }
    public String unit() { return unit; }
    public CalculationType calculationType() { return calculationType; }
}
