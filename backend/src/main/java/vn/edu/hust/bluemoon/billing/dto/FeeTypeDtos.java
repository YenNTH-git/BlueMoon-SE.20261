package vn.edu.hust.bluemoon.billing.dto;

import jakarta.validation.constraints.*;
import vn.edu.hust.bluemoon.billing.entity.FeeType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;

public final class FeeTypeDtos {
    private FeeTypeDtos() {}

    public record Create(@NotBlank @Size(max = 32) String code,
            @NotBlank @Size(max = 150) String name, @NotNull Nature nature) {}

    public record Update(@NotBlank @Size(max = 150) String name,
            @NotNull Nature nature, @NotNull Boolean active) {}

    public record View(String id, String code, String name, Nature nature, boolean active) {
        public static View from(FeeType type) {
            return new View(type.id().toString(), type.code(), type.name(), type.nature(), type.active());
        }
    }
}
