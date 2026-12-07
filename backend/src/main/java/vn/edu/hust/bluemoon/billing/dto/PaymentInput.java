package vn.edu.hust.bluemoon.billing.dto;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

public record PaymentInput(
        @JsonDeserialize(using = PaymentAmountDeserializer.class) @NotNull @Positive @Digits(integer = 18, fraction = 0) BigDecimal amount,
        @NotBlank @Size(max = 150) String payerName,
        @NotNull Method method,
        @Size(max = 500) String note) {

    public enum Method { CASH, TRANSFER }

    public PaymentInput {
        if (payerName != null) payerName = payerName.strip();
        if (note != null) {
            note = note.strip();
            if (note.isEmpty()) note = null;
        }
    }

    public String fingerprint(String subject) {
        String canonical = subject + ":" + amount.toBigIntegerExact() + ":" + method.name()
            + ":" + payerName.length() + ":" + payerName + ":" + (note == null ? "" : note);
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
