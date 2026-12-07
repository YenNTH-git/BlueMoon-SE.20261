package vn.edu.hust.bluemoon.billing.controller;

import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.service.PaymentOperationService;
import vn.edu.hust.bluemoon.billing.service.PaymentOperationService.Result;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/payments/operations")
public class PaymentOperationController {
    private final PaymentOperationService operations;

    public PaymentOperationController(PaymentOperationService operations) {
        this.operations = operations;
    }

    @GetMapping("/{key}")
    public ResponseEntity<Result> lookup(@PathVariable UUID key, @AuthenticationPrincipal AccountPrincipal actor) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(operations.lookup(key, actor.id()));
    }

    @PostMapping("/{key}/close")
    public ResponseEntity<Result> close(@PathVariable UUID key, @RequestHeader(value = "X-Payment-Account", required = false) String expectedAccount,
            @AuthenticationPrincipal AccountPrincipal actor) {
        PaymentOperationService.requireSessionAccount(expectedAccount, actor.id());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(operations.close(key, actor.id()));
    }
}
