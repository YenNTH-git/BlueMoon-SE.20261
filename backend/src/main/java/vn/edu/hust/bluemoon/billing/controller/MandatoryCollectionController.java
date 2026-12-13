package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.dto.PaymentInput;
import vn.edu.hust.bluemoon.billing.service.PaymentOperationService;
import vn.edu.hust.bluemoon.billing.service.MandatoryCollectionService;
import vn.edu.hust.bluemoon.billing.service.MandatoryCollectionService.*;
import vn.edu.hust.bluemoon.billing.service.UtilityChargeService;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/charges")
public class MandatoryCollectionController {
    private final MandatoryCollectionService collection;

    private final UtilityChargeService utilities;

    public MandatoryCollectionController(MandatoryCollectionService collection, UtilityChargeService utilities) {
        this.collection = collection;
        this.utilities = utilities;
    }

    @PostMapping("/utilities")
    @ResponseStatus(HttpStatus.CREATED)
    public Charge createUtility(@Valid @RequestBody UtilityChargeService.Input input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return utilities.create(input, actor.id());
    }

    @GetMapping
    public ChargePage list(@RequestParam(required=false) String apartmentCode,
            @RequestParam(required=false) YearMonth month, @RequestParam(required=false) Long feeTypeId,
            @RequestParam(required=false) PaymentStatus paymentStatus, @RequestParam(required=false) Long householdId, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return collection.list(apartmentCode, month, feeTypeId, paymentStatus, householdId, page, size);
    }

    @GetMapping("/fee-options")
    public List<FeeOption> feeOptions() { return collection.feeOptions(); }

    @GetMapping("/{id}")
    public Charge detail(@PathVariable long id) { return collection.detail(id); }

    @GetMapping("/{id}/payments")
    public PageResult<History> history(@PathVariable long id, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return collection.history(id, page, size);
    }

    @PostMapping("/{id}/payments")
    public ResponseEntity<Payment> collect(@PathVariable long id, @RequestHeader("Idempotency-Key") UUID key,
            @RequestHeader(value = "X-Payment-Account", required = false) String expectedAccount,
            @Valid @RequestBody PaymentInput input, @AuthenticationPrincipal AccountPrincipal actor) {
        PaymentOperationService.requireSessionAccount(expectedAccount, actor.id());
        var result = collection.collect(id, input, key, actor.id());
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK).body(result.payment());
    }

}
