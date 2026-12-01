package vn.edu.hust.bluemoon.housing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "apartments")
public class Apartment {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private int floor;
    @Column(name = "area_m2", precision = 10, scale = 2)
    private BigDecimal areaM2;
    private boolean active;

    protected Apartment() {}

    public Apartment(String code, int floor, BigDecimal areaM2, boolean active) {
        update(code, floor, areaM2, active);
    }

    public void update(String code, int floor, BigDecimal areaM2, boolean active) {
        this.code = code;
        this.floor = floor;
        this.areaM2 = areaM2;
        this.active = active;
    }

    public Long id() { return id; }
    public String code() { return code; }
    public int floor() { return floor; }
    public BigDecimal areaM2() { return areaM2; }
    public boolean active() { return active; }
}
