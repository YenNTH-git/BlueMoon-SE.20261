package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.dto.BillingDtos.*;
import vn.edu.hust.bluemoon.billing.service.BillingPeriodService;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1")
public class BillingPeriodController {
    private final BillingPeriodService billing;

    public BillingPeriodController(BillingPeriodService billing) { this.billing = billing; }

    @GetMapping("/fee-types/{id}/rates")
    public PageResult<Map<String,Object>> rates(@PathVariable long id, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.rates(id, page, size); }

    @PostMapping("/fee-types/{id}/rates")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> addRate(@PathVariable long id, @Valid @RequestBody RateInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.addRate(id, input, actor.id()); }

    @GetMapping("/billing-periods")
    public PageResult<Map<String,Object>> periods(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.list(page, size); }

    @PostMapping("/billing-periods")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(@Valid @RequestBody PeriodInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.create(input, actor.id()); }

    @PostMapping("/billing-periods/{id}/regenerate")
    public Map<String,Object> regenerate(@PathVariable long id, @Valid @RequestBody RevisionInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.regenerate(id, input.revision(), actor.id()); }

    @PostMapping("/billing-periods/{id}/finalize")
    public Map<String,Object> finalizePeriod(@PathVariable long id, @Valid @RequestBody RevisionInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.finalizePeriod(id, input.revision(), actor.id()); }

    @GetMapping("/billing-periods/{id}/charges")
    public PageResult<Map<String,Object>> charges(@PathVariable long id, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.charges(id, page, size); }

    @GetMapping("/billing-periods/{id}/notices/{householdId}")
    public Map<String,Object> notice(@PathVariable long id, @PathVariable long householdId) {
        return billing.notice(id, householdId);
    }
}
