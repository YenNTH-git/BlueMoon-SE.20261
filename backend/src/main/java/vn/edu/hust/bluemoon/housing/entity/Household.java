package vn.edu.hust.bluemoon.housing.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "households")
public class Household {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "apartment_id")
    private Apartment apartment;
    private String label;
    private LocalDate startedOn;
    private LocalDate endedOn;
    private Long headResidentId;

    protected Household() {}

    public Household(Apartment apartment, String label, LocalDate startedOn) {
        this.apartment = apartment;
        this.label = label;
        this.startedOn = startedOn;
    }

    public Long headResidentId() { return headResidentId; }
    public void setHead(Long residentId) { headResidentId = residentId; }
    public Long id() { return id; }
    public Apartment apartment() { return apartment; }
    public String label() { return label; }
    public LocalDate startedOn() { return startedOn; }
    public LocalDate endedOn() { return endedOn; }
    public void end(LocalDate date) { endedOn = date; }
    public void rename(String name) { label = name; }
}
