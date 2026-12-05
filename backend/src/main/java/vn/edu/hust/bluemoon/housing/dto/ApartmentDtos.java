package vn.edu.hust.bluemoon.housing.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.ResidentView;
import vn.edu.hust.bluemoon.housing.entity.Apartment;
import vn.edu.hust.bluemoon.housing.entity.Apartment.Status;

public final class ApartmentDtos {
    private ApartmentDtos() {}

    public record Create(
        @NotBlank @Size(max = 32) String code,
        @NotNull @DecimalMin("20") @DecimalMax("500") @Digits(integer = 3, fraction = 2) BigDecimal areaM2,
        Status status
    ) {}

    public record Update(@NotNull Status status) {}

    public record View(String id, String code, String tower, int floor, String areaM2, Status status,
            String headName, int residentCount) {
        public static View from(Apartment apartment, List<ResidentView> residents) {
            String headName = residents.stream().filter(ResidentView::head)
                .map(ResidentView::fullName).findFirst().orElse(null);
            return new View(apartment.id().toString(), apartment.code(), apartment.tower(), apartment.floor(),
                apartment.areaM2().toPlainString(), apartment.status(), headName, residents.size());
        }
    }

    public record Detail(
        @JsonUnwrapped View apartment,
        String balance,
        List<ResidentView> residents
    ) {}
}
