package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.dto.FeeTypeDtos.*;
import vn.edu.hust.bluemoon.billing.entity.FeeType.Nature;
import vn.edu.hust.bluemoon.billing.service.FeeTypeService;
import vn.edu.hust.bluemoon.common.dto.PageResult;

@RestController
@RequestMapping("/api/v1/fee-types")
public class FeeTypeController {
    private final FeeTypeService types;

    public FeeTypeController(FeeTypeService types) {
        this.types = types;
    }

    @GetMapping
    public PageResult<View> list(@RequestParam(required = false) String code, @RequestParam(required = false) Nature nature,
            @RequestParam(required = false) Boolean active, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return types.list(code, nature, active, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public View create(@Valid @RequestBody Create input) {
        return types.create(input);
    }

    @PatchMapping("/{id}")
    public View update(@PathVariable long id, @Valid @RequestBody Update input) {
        return types.update(id, input);
    }
}
