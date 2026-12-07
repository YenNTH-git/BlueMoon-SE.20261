package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.dto.FeeTypeDtos.*;
import vn.edu.hust.bluemoon.billing.dto.BillingDtos.RateInput;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;
import vn.edu.hust.bluemoon.billing.service.FeeTypeService;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/fee-types")
public class FeeTypeController {
    private final FeeTypeService types;

    public FeeTypeController(FeeTypeService types) {
        this.types = types;
    }

    @GetMapping("/{id}")
    public View detail(@PathVariable long id) {
        return types.detail(id);
    }

    @GetMapping
    public PageResult<View> list(@RequestParam(required = false) String code, @RequestParam(required = false) String search, @RequestParam(required = false) Nature nature,
            @RequestParam(required = false) Boolean active, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return types.list(code, search, nature, active, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public View create(@Valid @RequestBody Create input, @AuthenticationPrincipal AccountPrincipal actor) {
        return types.create(input, actor.id());
    }

    @PatchMapping("/{id}")
    public View update(@PathVariable long id, @Valid @RequestBody Update input) {
        return types.update(id, input);
    }

    @GetMapping("/{id}/rates")
    public PageResult<Map<String, Object>> rates(@PathVariable long id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return types.rates(id, page, size);
    }

    @PostMapping("/{id}/rates")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addRate(@PathVariable long id, @Valid @RequestBody RateInput input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return types.addRate(id, input, actor.id());
    }
}
