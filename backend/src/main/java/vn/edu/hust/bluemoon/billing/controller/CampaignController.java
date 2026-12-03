package vn.edu.hust.bluemoon.billing.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.service.CampaignService;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;

@RestController
@RequestMapping("/api/v1/campaigns")
public class CampaignController {
    private final CampaignService campaigns;

    public CampaignController(CampaignService campaigns) { this.campaigns = campaigns; }

    @GetMapping
    public PageResult<Map<String,Object>> list(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return campaigns.list(page, size); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(@Valid @RequestBody Create input, @AuthenticationPrincipal AccountPrincipal actor) {
        return campaigns.create(input.feeTypeId(), input.title(), input.startOn(), input.endOn(), actor.id());
    }

    @PostMapping("/{id}/close")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void close(@PathVariable long id, @AuthenticationPrincipal AccountPrincipal actor) {
        campaigns.close(id, actor.id());
    }

    public record Create(@NotNull @Positive Long feeTypeId, @NotBlank @Size(max=150) String title,
        @NotNull LocalDate startOn, LocalDate endOn) {}
}
