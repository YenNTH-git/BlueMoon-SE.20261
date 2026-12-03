package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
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
            @Valid @RequestBody Contribution request, @AuthenticationPrincipal AccountPrincipal actor) {
        var result = contributions.receive(request.campaignId(), request.householdId(), request.amount(), operationId, actor.id());
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.payment());
    }

    public record Contribution(@NotNull @Positive Long campaignId, @NotNull @Positive Long householdId,
            @NotNull @Positive @Digits(integer=18, fraction=0) BigDecimal amount) {}
}
