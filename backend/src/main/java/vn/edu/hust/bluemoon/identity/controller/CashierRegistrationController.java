package vn.edu.hust.bluemoon.identity.controller;

import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;
import vn.edu.hust.bluemoon.identity.service.CashierRegistrationService;
import vn.edu.hust.bluemoon.identity.service.CashierRegistrationService.*;

@RestController
@RequestMapping("/api/v1")
public class CashierRegistrationController {
    private final CashierRegistrationService service;

    public CashierRegistrationController(CashierRegistrationService service) {
        this.service = service;
    }

    @GetMapping("/cashier-registration/buildings")
    public List<Map<String,Object>> buildings() {
        return service.buildings();
    }

    @PostMapping("/cashier-registration")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void register(@Valid @RequestBody Application input) {
        service.submit(input);
    }

    @GetMapping("/accounts/registration-requests")
    public PageResult<Map<String,Object>> queue(@RequestParam(required=false) Status status,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return service.list(status, page, size);
    }

    @PostMapping("/accounts/registration-requests/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void review(@PathVariable long id, @Valid @RequestBody Review input,
            @AuthenticationPrincipal AccountPrincipal reviewer) {
        service.review(id, input, reviewer.id());
    }
}
