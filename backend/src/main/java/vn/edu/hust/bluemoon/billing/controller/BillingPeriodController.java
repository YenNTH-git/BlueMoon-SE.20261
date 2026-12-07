package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import java.util.Map;
import java.time.YearMonth;
import org.springframework.http.ResponseEntity;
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

    @GetMapping("/billing-periods")
    public PageResult<Map<String,Object>> periods(@RequestParam(required=false) YearMonth month, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.list(month, page, size); }

    @GetMapping("/billing-periods/{id}")
    public Map<String,Object> period(@PathVariable long id) { return billing.detail(id); }

    @PostMapping("/billing-periods")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(@Valid @RequestBody PeriodInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.create(input, actor.id()); }

    @PostMapping("/billing-periods/{id}/regenerate")
    public Map<String,Object> regenerate(@PathVariable long id, @Valid @RequestBody RevisionInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.regenerate(id, input.revision(), actor.id()); }

    @PostMapping("/billing-periods/{id}/finalize")
    public Map<String,Object> finalizePeriod(@PathVariable long id, @Valid @RequestBody FinalizeInput input,
            @AuthenticationPrincipal AccountPrincipal actor) { return billing.finalizePeriod(id, input.revision(), input.acceptWarnings(), actor.id()); }

    @GetMapping("/billing-periods/{id}/charges")
    public PageResult<Map<String,Object>> charges(@PathVariable long id, @RequestParam(required=false) String apartmentCode, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.charges(id, apartmentCode, page, size); }

    @GetMapping("/billing-periods/{id}/issues")
    public PageResult<Map<String,Object>> issues(@PathVariable long id, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return billing.issues(id, page, size); }

    @GetMapping("/billing-periods/{id}/notices")
    public PageResult<Map<String,Object>> notices(@PathVariable long id, @RequestParam(required=false) String apartmentCode,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return billing.notices(id, apartmentCode, page, size);
    }

    @GetMapping("/billing-periods/{id}/notices/export")
    public ResponseEntity<String> export(@PathVariable long id, @RequestParam(required=false) String apartmentCode) {
        return billing.exportNotices(id, apartmentCode).download("bluemoon-thong-bao-thu.csv");
    }

    @GetMapping("/billing-periods/{id}/notices/{householdId}")
    public Map<String,Object> notice(@PathVariable long id, @PathVariable long householdId, @RequestParam(defaultValue="false") boolean preview) {
        return billing.notice(id, householdId, preview);
    }
}
