package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.housing.dto.ApartmentDtos.*;
import vn.edu.hust.bluemoon.housing.service.ApartmentService;

@RestController
@RequestMapping("/api/v1/apartments")
public class ApartmentController {
    private final ApartmentService apartments;

    public ApartmentController(ApartmentService apartments) {
        this.apartments = apartments;
    }

    @GetMapping
    public PageResult<View> list(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) Integer floor,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication authentication) {
        return apartments.list(code, floor, active, isAdmin(authentication), page, size);
    }

    @GetMapping("/{id}")
    public View detail(@PathVariable long id, Authentication authentication) {
        return apartments.detail(id, isAdmin(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public View create(@Valid @RequestBody Create input) {
        return apartments.create(input);
    }

    @PatchMapping("/{id}")
    public View update(@PathVariable long id, @Valid @RequestBody Update input) {
        return apartments.update(id, input);
    }

    private boolean isAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN"));
    }
}
