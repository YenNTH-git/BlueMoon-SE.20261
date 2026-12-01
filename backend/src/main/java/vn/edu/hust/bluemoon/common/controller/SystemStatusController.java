package vn.edu.hust.bluemoon.common.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.common.service.SystemStatusService;

@RestController
@RequestMapping("/api/v1")
public class SystemStatusController {
    private final SystemStatusService status;

    public SystemStatusController(SystemStatusService status) {
        this.status = status;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResponse> health() {
        status.checkDatabase();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .body(new HealthResponse("UP", "UP"));
    }

    public record HealthResponse(String status, String database) {}
}
