package vn.edu.hust.bluemoon.billing.controller;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.dto.PaymentInput;
import vn.edu.hust.bluemoon.billing.service.PaymentOperationService;
import vn.edu.hust.bluemoon.billing.dto.PaymentAmountDeserializer;
import vn.edu.hust.bluemoon.billing.service.ContributionService;
import vn.edu.hust.bluemoon.billing.service.ContributionService.Payment;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1")
public class ContributionController {
    private final ContributionService contributions;

    public ContributionController(ContributionService contributions) { this.contributions = contributions; }

    @GetMapping("/contribution-household")
    public Map<String,Object> household(@RequestParam String apartmentCode) {
        return contributions.household(apartmentCode);
    }

    @PostMapping("/payments")
    public ResponseEntity<Payment> receive(@RequestHeader("Idempotency-Key") UUID operationId,
            @RequestHeader(value = "X-Payment-Account", required = false) String expectedAccount,
            @Valid @RequestBody Contribution request, @AuthenticationPrincipal AccountPrincipal actor) {
        PaymentOperationService.requireSessionAccount(expectedAccount, actor.id());
        var input = new PaymentInput(request.amount(), request.payerName(), request.method(), request.note());
        var result = contributions.receive(request.campaignId(), request.apartmentId(), input, operationId, actor.id());
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.payment());
    }

    public record Contribution(@NotNull @Positive Long campaignId, @NotNull @Positive Long apartmentId,
            @JsonDeserialize(using = PaymentAmountDeserializer.class) @NotNull @Positive @Digits(integer=18, fraction=0) BigDecimal amount,
            @NotBlank @Size(max=150) String payerName, @NotNull PaymentInput.Method method,
            @Size(max=500) String note) {}
}
