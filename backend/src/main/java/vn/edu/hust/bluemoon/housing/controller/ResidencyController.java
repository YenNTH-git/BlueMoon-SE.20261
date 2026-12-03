package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.housing.service.ResidencyService;
import vn.edu.hust.bluemoon.housing.service.ResidencyService.Type;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/residents/{id}/residency-events")
public class ResidencyController {
    private final ResidencyService residency;

    public ResidencyController(ResidencyService residency) { this.residency = residency; }

    @GetMapping
    public Map<String,Object> history(@PathVariable long id, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return residency.history(id, page, size); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> add(@PathVariable long id, @Valid @RequestBody Event input,
            @AuthenticationPrincipal AccountPrincipal actor) {
        return residency.add(id, input.type(), input.startOn(), input.endOn(), actor.id());
    }

    public record Event(@NotNull Type type, @NotNull LocalDate startOn, LocalDate endOn) {}
}
