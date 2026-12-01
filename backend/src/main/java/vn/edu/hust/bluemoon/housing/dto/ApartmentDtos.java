package vn.edu.hust.bluemoon.housing.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import vn.edu.hust.bluemoon.housing.entity.Apartment;
import vn.edu.hust.bluemoon.housing.entity.Household;

public final class ApartmentDtos {
    private ApartmentDtos() {}

    public record HouseholdInput(@NotBlank @Size(max = 150) String label, @NotNull LocalDate startedOn) {}

    public record Create(
        @NotBlank @Size(max = 32) String code,
        @NotNull Integer floor,
        @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal areaM2,
        @NotNull Boolean active,
        @Valid HouseholdInput household
    ) {}

    public record Update(
        @NotBlank @Size(max = 32) String code,
        @NotNull Integer floor,
        @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal areaM2,
        @NotNull Boolean active
    ) {}

    public record HouseholdSummary(String id, String label, LocalDate startedOn) {
        public static HouseholdSummary from(Household household) {
            return new HouseholdSummary(household.id().toString(), household.label(), household.startedOn());
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record View(String id, String code, Integer floor, String areaM2, Boolean active, HouseholdSummary household) {
        public static View from(Apartment apartment, boolean fullAccess, HouseholdSummary household) {
            return fullAccess
                ? new View(apartment.id().toString(), apartment.code(), apartment.floor(),
                    apartment.areaM2().toPlainString(), apartment.active(), household)
                : new View(apartment.id().toString(), apartment.code(), null, null, null, null);
        }
    }
}
