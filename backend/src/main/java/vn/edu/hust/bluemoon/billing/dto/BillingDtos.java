package vn.edu.hust.bluemoon.billing.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.YearMonth;

public final class BillingDtos {
    private BillingDtos() {}

    public record RateInput(@NotNull YearMonth effectiveMonth,
        @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 0) BigDecimal unitPrice,
        @NotBlank @Size(max = 500) String reason) {}
    public record PeriodInput(@NotNull YearMonth month) {}
    public record FinalizeInput(@NotNull @PositiveOrZero Long revision, boolean acceptWarnings) {}
    public record RevisionInput(@NotNull @PositiveOrZero Long revision) {}
}
