package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.entity.Resident.Verification;
import vn.edu.hust.bluemoon.housing.service.HouseholdService;

@RestController
@RequestMapping("/api/v1/residents")
public class HouseholdController {
    private final HouseholdService households;

    public HouseholdController(HouseholdService households) {
        this.households = households;
    }

    @GetMapping
    public PageResult<ResidentView> residents(@RequestParam(required = false) String search,
            @RequestParam(required = false) String fullName, @RequestParam(required = false) String apartmentCode,
            @RequestParam(required = false) HouseholdRole role, @RequestParam(required = false) ResidencyType residencyType,
            @RequestParam(required = false) Verification verificationStatus,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return households.residents(search == null ? fullName : search, apartmentCode, role, residencyType, verificationStatus, page, size);
    }

    @GetMapping("/{id}")
    public ResidentView detail(@PathVariable long id) {
        return households.detail(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ResidentView addResident(@Valid @RequestBody ResidentInput input) {
        return households.addResident(input);
    }

    @PostMapping("/{id}/verify")
    public ResidentView verify(@PathVariable long id) {
        return households.verify(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        households.delete(id);
    }
}
