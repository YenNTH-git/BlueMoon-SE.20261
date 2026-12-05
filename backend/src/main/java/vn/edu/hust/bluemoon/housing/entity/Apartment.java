package vn.edu.hust.bluemoon.housing.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "apartments")
public class Apartment {
    public enum Status { OCCUPIED, VACANT }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private String tower;
    private int floor;
    @Column(name = "area_m2", precision = 10, scale = 2)
    private BigDecimal areaM2;
    private boolean active;
    @Enumerated(EnumType.STRING)
    @Column(columnDefinition = "varchar(16)")
    private Status occupancyStatus;

    protected Apartment() {}

    public Apartment(String code, String tower, int floor, BigDecimal areaM2) {
        this.code = code;
        this.tower = tower;
        this.floor = floor;
        this.areaM2 = areaM2;
        setStatus(Status.VACANT);
    }

    public void setStatus(Status status) {
        occupancyStatus = status;
        active = status == Status.OCCUPIED;
    }

    public Long id() { return id; }
    public String code() { return code; }
    public String tower() { return tower; }
    public int floor() { return floor; }
    public BigDecimal areaM2() { return areaM2; }
    public Status status() { return occupancyStatus; }
}
