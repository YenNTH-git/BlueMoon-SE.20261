package vn.edu.hust.bluemoon.billing.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;

public final class BillingDtos {
    private BillingDtos() {}

    public record RateInput(@NotNull YearMonth effectiveMonth,
        @NotNull @Positive @Digits(integer = 12, fraction = 4) BigDecimal unitPrice) {}
    public record PeriodInput(@NotNull YearMonth month, @NotNull LocalDate dueOn) {}
    public record RevisionInput(@NotNull @PositiveOrZero Long revision) {}
}
