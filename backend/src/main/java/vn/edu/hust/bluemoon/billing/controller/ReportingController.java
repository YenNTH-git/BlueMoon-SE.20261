package vn.edu.hust.bluemoon.billing.controller;

import java.time.YearMonth;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.service.ReportingService;
import vn.edu.hust.bluemoon.billing.service.ReportingService.FeeFilter;

@RestController
@RequestMapping("/api/v1")
public class ReportingController {
    private final ReportingService reports;

    public ReportingController(ReportingService reports) {
        this.reports = reports;
    }

    @GetMapping("/dashboard")
    public Object dashboard(Authentication authentication, @RequestParam(required = false) YearMonth month) {
        boolean admin = authentication.getAuthorities().stream().anyMatch(role -> role.getAuthority().equals("ROLE_ADMIN"));
        return reports.dashboard(admin, month);
    }

    @GetMapping("/reports/fees")
    public ReportingService.FeeReport fees(@ModelAttribute FeeFilter filter, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return reports.fees(filter, page, size);
    }

    @GetMapping("/reports/campaigns")
    public List<ReportingService.Fund> campaigns() {
        return reports.funds();
    }

    @GetMapping("/reports/residency")
    public ReportingService.Residency residency() {
        return reports.residency();
    }

    @GetMapping("/reports/export")
    public ResponseEntity<String> export(@RequestParam ReportingService.ReportKind kind, @ModelAttribute FeeFilter filter) {
        return reports.export(kind, filter).download("baocao-" + kind.name().toLowerCase(java.util.Locale.ROOT) + ".csv");
    }
}
