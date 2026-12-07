package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;
import vn.edu.hust.bluemoon.housing.service.HouseholdService.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.housing.dto.HouseholdDtos.*;
import vn.edu.hust.bluemoon.housing.entity.Resident.HouseholdRole;
import vn.edu.hust.bluemoon.housing.entity.Resident.ResidencyType;
import vn.edu.hust.bluemoon.housing.entity.Resident.Verification;
import vn.edu.hust.bluemoon.housing.service.HouseholdService;

@RestController
@RequestMapping("/api/v1")
public class HouseholdController {
    private final HouseholdService households;

    public HouseholdController(HouseholdService households) {
        this.households = households;
    }

    @GetMapping("/residents")
    public PageResult<ResidentView> residents(@RequestParam(required = false) String search,
            @RequestParam(required = false) String fullName, @RequestParam(required = false) String apartmentCode,
            @RequestParam(required = false) HouseholdRole role, @RequestParam(required = false) ResidencyType residencyType,
            @RequestParam(required = false) Verification verificationStatus,
            @RequestParam(defaultValue = "CURRENT") Scope scope, @RequestParam(required = false) String currentStatus,
            @RequestParam(required = false) Long householdId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return households.residents(search == null ? fullName : search, apartmentCode, role, residencyType, verificationStatus, scope, currentStatus, householdId, page, size);
    }

    @GetMapping("/residents/{id}")
    public ResidentView detail(@PathVariable long id) {
        return households.detail(id);
    }

    @PostMapping("/residents")
    @ResponseStatus(HttpStatus.CREATED)
    public ResidentView addResident(@Valid @RequestBody ResidentInput input, @AuthenticationPrincipal AccountPrincipal actor) {
        return households.addResident(input, actor.id());
    }

    @PostMapping("/residents/{id}/verify")
    public ResidentView verify(@PathVariable long id, @AuthenticationPrincipal AccountPrincipal actor) {
        return households.verify(id, actor.id());
    }

    @DeleteMapping("/residents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id, @AuthenticationPrincipal AccountPrincipal actor) {
        households.delete(id, actor.id());
    }

    @PatchMapping("/residents/{id}")
    public ResidentView update(@PathVariable long id, @Valid @RequestBody ProfileInput input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return households.update(id, input, actor.id());
    }

    @GetMapping("/residents/{id}/residency-events")
    public Timeline history(@PathVariable long id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return households.history(id, page, size);
    }

    @PostMapping("/residents/{id}/residency-events")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> record(@PathVariable long id, @Valid @RequestBody Event input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return households.record(id, input.type(), input.startOn(), input.endOn(), actor.id());
    }

    @GetMapping("/residents/export")
    public ResponseEntity<String> export(@RequestParam(required = false) String apartmentCode,
            @RequestParam(required = false) String currentStatus, @AuthenticationPrincipal AccountPrincipal actor) {
        return households.export(apartmentCode, currentStatus, actor.id()).download("bluemoon-cu-tru.csv");
    }

    @GetMapping("/households")
    public PageResult<HouseholdView> households(@RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean active, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return households.listHouseholds(search, active, page, size);
    }

    @GetMapping("/households/{id}")
    public HouseholdView household(@PathVariable long id) {
        return households.household(id);
    }

    @PatchMapping("/households/{id}")
    public HouseholdView rename(@PathVariable long id, @Valid @RequestBody HouseholdInput input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return households.rename(id, input, actor.id());
    }

    @PatchMapping("/households/{id}/head")
    public HouseholdView head(@PathVariable long id, @Valid @RequestBody HeadInput input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return households.changeHead(id, input.residentId(), actor.id());
    }

    public record Event(@NotNull EventType type, @NotNull LocalDate startOn, LocalDate endOn) {}
}
