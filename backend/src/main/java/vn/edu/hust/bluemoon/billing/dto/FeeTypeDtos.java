package vn.edu.hust.bluemoon.billing.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.YearMonth;
import vn.edu.hust.bluemoon.billing.entity.FeeType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.CalculationType;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;

public final class FeeTypeDtos {
    private FeeTypeDtos() {}

    public record Create(@NotBlank @Size(max = 150) String name,
            @NotBlank @Size(max = 500) String description, @NotBlank @Size(max = 40) String unit,
            @NotNull CalculationType calculationType, @NotNull YearMonth effectiveMonth,
            @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 0) BigDecimal unitPrice) {}

    public record Update(@NotBlank @Size(max = 150) String name,
            Nature nature, @NotNull Boolean active, @Size(max = 500) String description,
            @Size(max = 40) String unit, CalculationType calculationType) {}

    public record View(String id, String code, String name, Nature nature, boolean active, String description,
            String unit, CalculationType calculationType, String unitPrice, String effectiveMonth) {
        public static View from(FeeType type, String price, String month) {
            return new View(type.id().toString(), type.code(), type.name(), type.nature(), type.active(),
                type.description(), type.unit(), type.calculationType(), price, month);
        }
    }
}
