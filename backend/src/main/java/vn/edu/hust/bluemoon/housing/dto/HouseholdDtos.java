package vn.edu.hust.bluemoon.housing.dto;

import jakarta.validation.constraints.*;
import vn.edu.hust.bluemoon.housing.entity.Resident;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.entity.Resident.Verification;

public final class HouseholdDtos {
    private HouseholdDtos() {}

    public record ResidentInput(
        @NotBlank @Size(max = 32) String apartmentCode,
        @NotBlank @Size(min = 3, max = 150) String fullName,
        @NotBlank @Size(min = 9, max = 16) @Pattern(regexp = "[+]?[0-9][0-9 .()-]*[0-9]") String phone,
        @NotNull HouseholdRole role,
        @NotNull ResidencyType residencyType
    ) {}

    public record ResidentView(String id, String code, String fullName, String apartmentCode, String phone,
            HouseholdRole role, ResidencyType residencyType, Verification verificationStatus) {
        public static ResidentView from(Resident resident) {
            return new ResidentView(resident.id().toString(), resident.residentCode(), resident.fullName(),
                resident.household().apartment().code(), resident.phone(), resident.role(),
                resident.residencyType(), resident.verificationStatus());
        }

        public boolean head() { return role == HouseholdRole.HEAD; }
    }
}
