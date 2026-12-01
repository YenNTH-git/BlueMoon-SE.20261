package vn.edu.hust.bluemoon.housing.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import vn.edu.hust.bluemoon.housing.entity.*;

public final class HouseholdDtos {
    private HouseholdDtos() {}

    public record Create(
        @NotBlank @Size(max = 32) String apartmentCode,
        @NotBlank @Size(max = 150) String label,
        @NotNull LocalDate startedOn
    ) {}

    public record Head(@NotNull @Positive Long residentId) {}

    public record ResidentInput(@NotBlank @Size(max = 150) String fullName) {}

    public record HouseholdView(String id, String label, String apartmentId, String apartmentCode,
            LocalDate startedOn, LocalDate endedOn, String headResidentId, String headName) {
        public static HouseholdView from(Household household, String headName) {
            return new HouseholdView(household.id().toString(), household.label(), household.apartment().id().toString(),
                household.apartment().code(), household.startedOn(), household.endedOn(),
                household.headResidentId() == null ? null : household.headResidentId().toString(), headName);
        }
    }

    public record ResidentView(String id, String fullName, String householdId, String householdLabel,
            String apartmentCode, boolean head) {
        public static ResidentView from(Resident resident) {
            Household household = resident.household();
            return new ResidentView(resident.id().toString(), resident.fullName(), household.id().toString(),
                household.label(), household.apartment().code(), resident.id().equals(household.headResidentId()));
        }
    }
}
