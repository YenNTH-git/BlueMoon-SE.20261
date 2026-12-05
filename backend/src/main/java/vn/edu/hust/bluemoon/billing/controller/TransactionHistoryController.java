package vn.edu.hust.bluemoon.billing.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.edu.hust.bluemoon.billing.service.TransactionHistoryService;
import vn.edu.hust.bluemoon.billing.service.TransactionHistoryService.Filter;
import vn.edu.hust.bluemoon.common.dto.PageResult;

@RestController
@RequestMapping("/api/v1/transactions")
public class TransactionHistoryController {
    private final TransactionHistoryService history;

    public TransactionHistoryController(TransactionHistoryService history) {
        this.history = history;
    }

    @GetMapping
    public PageResult<TransactionHistoryService.PaymentRow> list(@ModelAttribute Filter filter,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return history.list(filter, page, size);
    }

    @GetMapping("/export")
    public ResponseEntity<String> export(@ModelAttribute Filter filter) {
        return history.export(filter).download("giao-dich-bluemoon.csv");
    }

    @GetMapping("/{id}")
    public TransactionHistoryService.Detail detail(@PathVariable long id,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return history.detail(id, page, size);
    }

    @GetMapping("/{id}/receipt")
    public TransactionHistoryService.PaymentRow receipt(@PathVariable long id) {
        return history.receipt(id);
    }
}
