package vn.edu.hust.bluemoon.housing.controller;

import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.housing.dto.ApartmentDtos.*;
import vn.edu.hust.bluemoon.housing.entity.Apartment.Status;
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
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String code,
            @RequestParam(required = false) Integer floor,
            @RequestParam(required = false) Status status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return apartments.list(search == null ? code : search, floor, status, page, size);
    }

    @GetMapping("/{id}")
    public Detail detail(@PathVariable long id) {
        return apartments.detail(id);
    }

    @GetMapping("/options")
    public List<String> options() {
        return apartments.codes();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Detail create(@Valid @RequestBody Create input, @AuthenticationPrincipal AccountPrincipal actor) {
        return apartments.create(input, actor.id());
    }

    @PatchMapping("/{id}")
    public Detail update(@PathVariable long id, @Valid @RequestBody Update input, @AuthenticationPrincipal AccountPrincipal actor) {
        return apartments.update(id, input, actor.id());
    }
}
