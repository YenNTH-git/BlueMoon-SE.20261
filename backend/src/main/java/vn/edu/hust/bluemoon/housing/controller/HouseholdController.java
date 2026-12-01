package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.service.HouseholdService;

@RestController
@RequestMapping("/api/v1")
public class HouseholdController {
    private final HouseholdService households;

    public HouseholdController(HouseholdService households) {
        this.households = households;
    }

    @GetMapping("/households")
    public PageResult<HouseholdView> list(@RequestParam(required = false) String apartmentCode,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return households.list(apartmentCode, page, size);
    }

    @PostMapping("/households")
    @ResponseStatus(HttpStatus.CREATED)
    public HouseholdView create(@Valid @RequestBody Create input) {
        return households.create(input);
    }

    @PatchMapping("/households/{id}/head")
    public HouseholdView head(@PathVariable long id, @Valid @RequestBody Head input) {
        return households.setHead(id, input);
    }

    @GetMapping("/residents")
    public PageResult<ResidentView> residents(@RequestParam(required = false) String fullName,
            @RequestParam(required = false) String apartmentCode, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return households.residents(null, fullName, apartmentCode, page, size);
    }

    @GetMapping("/households/{id}/residents")
    public PageResult<ResidentView> residentsOf(@PathVariable long id, @RequestParam(required = false) String fullName,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return households.residents(id, fullName, null, page, size);
    }

    @PostMapping("/households/{id}/residents")
    @ResponseStatus(HttpStatus.CREATED)
    public ResidentView addResident(@PathVariable long id, @Valid @RequestBody ResidentInput input) {
        return households.addResident(id, input);
    }

    @PatchMapping("/households/{id}/residents/{residentId}")
    public ResidentView editResident(@PathVariable long id, @PathVariable long residentId,
            @Valid @RequestBody ResidentInput input) {
        return households.updateResident(id, residentId, input);
    }
}
