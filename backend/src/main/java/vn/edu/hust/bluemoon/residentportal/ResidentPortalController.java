package vn.edu.hust.bluemoon.residentportal;

import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.service.MandatoryCollectionService.*;
import vn.edu.hust.bluemoon.billing.service.TransactionHistoryService.PaymentRow;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.identity.service.AccountDetailsService.AccountPrincipal;
import vn.edu.hust.bluemoon.identity.service.AccountService;
import vn.edu.hust.bluemoon.residentportal.ResidentPortalService.*;

@RestController
@RequestMapping("/api/v1/resident-portal")
public class ResidentPortalController {
    private final ResidentPortalService portal;
    private final AccountService accounts;
    public ResidentPortalController(ResidentPortalService portal, AccountService accounts) {
        this.portal = portal;
        this.accounts = accounts;
    }

    @GetMapping("/home")
    public Map<String,Object> home(@AuthenticationPrincipal AccountPrincipal actor) {
        return portal.home(actor.id());
    }

    @GetMapping("/charges")
    public ChargePage charges(@AuthenticationPrincipal AccountPrincipal actor, @RequestParam(required=false) YearMonth month,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.charges(actor.id(), month, page, size);
    }

    @GetMapping("/charges/{id}")
    public Charge charge(@AuthenticationPrincipal AccountPrincipal actor, @PathVariable long id) {
        return portal.charge(actor.id(), id);
    }

    @GetMapping("/transactions")
    public PageResult<PaymentRow> transactions(@AuthenticationPrincipal AccountPrincipal actor,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.transactions(actor.id(), page, size);
    }

    @GetMapping("/campaigns")
    public PageResult<Map<String,Object>> campaigns(@AuthenticationPrincipal AccountPrincipal actor, @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return portal.campaigns(actor.id(), page, size);
    }

    @GetMapping("/members")
    public PageResult<Map<String,Object>> members(@AuthenticationPrincipal AccountPrincipal actor,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.memberRequests(actor.id(), page, size);
    }

    @PostMapping("/members")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void submitMember(@AuthenticationPrincipal AccountPrincipal actor, @Valid @RequestBody MemberInput input) {
        portal.submitMember(actor.id(), input);
    }

    @GetMapping("/feedback")
    public PageResult<Map<String,Object>> feedback(@AuthenticationPrincipal AccountPrincipal actor,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.feedback(actor.id(), page, size);
    }

    @PostMapping("/feedback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void submitFeedback(@AuthenticationPrincipal AccountPrincipal actor, @Valid @RequestBody FeedbackInput input) {
        portal.submitFeedback(actor.id(), input);
    }

    @GetMapping("/admin/members")
    public PageResult<Map<String,Object>> memberQueue(@RequestParam(required=false) RequestStatus status,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.memberQueue(status, page, size);
    }

    @PostMapping("/admin/members/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reviewMember(@AuthenticationPrincipal AccountPrincipal actor, @PathVariable long id,
            @Valid @RequestBody ReviewInput input) {
        portal.reviewMember(id, input.decision(), actor.id());
    }

    @GetMapping("/admin/feedback")
    public PageResult<Map<String,Object>> feedbackQueue(@RequestParam(required=false) RequestStatus status,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        return portal.feedbackQueue(status, page, size);
    }

    @PostMapping("/admin/feedback/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reviewFeedback(@AuthenticationPrincipal AccountPrincipal actor, @PathVariable long id,
            @Valid @RequestBody ReviewInput input) {
        portal.reviewFeedback(id, input.decision(), actor.id());
    }

    @GetMapping("/admin/accounts")
    public PageResult<Map<String,Object>> accounts(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        return portal.householdAccounts(page, size);
    }

    @PostMapping("/admin/accounts")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void provision(@AuthenticationPrincipal AccountPrincipal actor, @Valid @RequestBody ProvisionInput input) {
        portal.provision(input, actor);
    }

    @PatchMapping("/admin/accounts/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void lock(@AuthenticationPrincipal AccountPrincipal actor, @PathVariable long id,
            @Valid @RequestBody LockInput input) {
        accounts.setHouseholdAccountStatus(id, input.locked(), actor);
    }
}
