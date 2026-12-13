package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.housing.service.HouseholdVehicleService;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/household-vehicles")
@PreAuthorize("hasRole('ADMIN')")
public class HouseholdVehicleController {
    private final HouseholdVehicleService vehicles;

    public HouseholdVehicleController(HouseholdVehicleService vehicles) {
        this.vehicles = vehicles;
    }

    @GetMapping
    public Object list(@RequestParam(defaultValue = "") String apartmentCode,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return vehicles.list(apartmentCode, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Object register(@Valid @RequestBody Registration input, @AuthenticationPrincipal AccountPrincipal admin) {
        return vehicles.register(input.apartmentCode(), input.vehicleType().name(), input.plate(), admin.id());
    }

    public enum VehicleType { CAR, MOTORBIKE }

    public record Registration(@NotBlank @Size(max = 32) String apartmentCode,
            @NotNull VehicleType vehicleType, @NotBlank @Size(max = 40) String plate) {}
}
