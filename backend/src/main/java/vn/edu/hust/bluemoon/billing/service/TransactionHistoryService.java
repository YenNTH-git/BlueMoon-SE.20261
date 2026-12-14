package vn.edu.hust.bluemoon.billing.service;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.CsvDocument;
import vn.edu.hust.bluemoon.common.dto.PageResult;
import vn.edu.hust.bluemoon.common.exception.ApiException;

@Service
public class TransactionHistoryService {
    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String PAYMENT_VIEW = """
        SELECT p.id, p.receipt_code, p.short_code, p.charge_id, p.campaign_id,
            COALESCE(p.apartment_id,c.apartment_id,h.apartment_id) AS apartment_id,
            COALESCE(p.apartment_code_snapshot,a.code) AS apartment_code,
            a.code AS current_apartment_code,
            COALESCE(c.household_id,p.contribution_household_id) AS household_id,
            p.payer_name, COALESCE(p.content_snapshot,c.fee_name_snapshot,g.title) AS content,
            DATE_FORMAT(b.billing_month,'%Y-%m') AS month, p.amount, p.received_at, p.method, p.note,
            COALESCE(p.collector_snapshot,u.display_name) AS collector,
            EXISTS(SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id) AS reversed
        FROM payments p
        LEFT JOIN charges c ON c.id=p.charge_id
        LEFT JOIN billing_periods b ON b.id=c.period_id
        LEFT JOIN campaigns g ON g.id=p.campaign_id
        LEFT JOIN households h ON h.id=p.contribution_household_id
        LEFT JOIN apartments a ON a.id=COALESCE(p.apartment_id,c.apartment_id,h.apartment_id)
        JOIN accounts u ON u.id=p.recorded_by
        """;
    private static final String VIEW_FROM = " FROM (" + PAYMENT_VIEW + ") AS history";
    private static final String ORDER = " ORDER BY received_at DESC,id DESC";
    private final JdbcTemplate jdbc;

    public TransactionHistoryService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PageResult<PaymentRow> list(Filter filter, int page, int size) {
        return page(criteria(filter), page, size);
    }

    @Transactional(readOnly = true)
    public PageResult<PaymentRow> listForHousehold(long householdId, int page, int size) {
        return page(new Criteria(" WHERE household_id=?", List.of(householdId)), page, size);
    }

    @Transactional(readOnly = true)
    public Detail detail(long id, int page, int size) {
        PaymentRow payment = find(id);
        Criteria group;
        ChargeBalance balance = null;
        if (payment.chargeId() != null) {
            group = new Criteria(" WHERE charge_id=?", List.of(Long.valueOf(payment.chargeId())));
            balance = jdbc.queryForObject("""
                SELECT amount,paid,balance FROM mandatory_charge_debt WHERE charge_id=?
                """, (rs, index) -> new ChargeBalance(rs.getString("amount"), rs.getString("paid"), rs.getString("balance")),
                Long.valueOf(payment.chargeId()));
        } else if (payment.apartmentId() != null) {
            group = new Criteria(" WHERE campaign_id=? AND apartment_id=?",
                List.of(Long.valueOf(payment.campaignId()), Long.valueOf(payment.apartmentId())));
        } else {
            group = new Criteria(" WHERE id=?", List.of(id));
        }
        return new Detail(payment, balance, page(group, page, size));
    }

    @Transactional(readOnly = true)
    public PaymentRow receipt(long id) {
        return find(id);
    }

    @Transactional(readOnly = true)
    public CsvDocument export(Filter filter) {
        Criteria criteria = criteria(filter);
        var csv = new CsvDocument();
        csv.row("Phạm vi", "Mọi giao dịch khớp bộ lọc",
            "Tìm", filter.search(), "Loại", filter.kind(), "Phương thức", filter.method(),
            "Từ", filter.from(), "Đến", filter.to());
        csv.row("Mã GD", "Mã căn", "Người nộp", "Nội dung", "Tháng", "Số tiền (VND)", "Giờ Việt Nam",
            "Phương thức", "Người thu", "Ghi chú", "Trạng thái");
        jdbc.query("SELECT *" + VIEW_FROM + criteria.sql() + ORDER, rs -> {
            PaymentRow row = map(rs, 0);
            csv.row(row.shortCode() == null || row.shortCode().isBlank() ? row.receiptCode() : row.shortCode(),
                row.currentApartmentCode() == null ? row.apartmentCode() : row.currentApartmentCode(),
                row.payerName(), row.content(), row.month(),
                new java.math.BigDecimal(row.amount()), row.receivedAt().atZone(VIETNAM).toOffsetDateTime(),
                row.method() == null ? null : row.method() == Method.CASH ? "Tiền mặt" : "Chuyển khoản",
                row.collector(), row.note(), row.reversed() ? "Đã đảo trước BRS" : "Đã thu");
        }, criteria.args().toArray());
        return csv;
    }

    private PaymentRow find(long id) {
        return jdbc.query("SELECT *" + VIEW_FROM + " WHERE id=?", this::map, id).stream().findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PAYMENT_NOT_FOUND", "Không tìm thấy giao dịch."));
    }

    private PageResult<PaymentRow> page(Criteria criteria, int page, int size) {
        var request = PageResult.request(page, size);
        long total = jdbc.queryForObject("SELECT COUNT(*)" + VIEW_FROM + criteria.sql(), Long.class, criteria.args().toArray());
        var args = new ArrayList<>(criteria.args());
        args.add(size);
        args.add(request.getOffset());
        return new PageResult<>(jdbc.query("SELECT *" + VIEW_FROM + criteria.sql() + ORDER + " LIMIT ? OFFSET ?",
            this::map, args.toArray()), page, size, total);
    }

    private Criteria criteria(Filter filter) {
        if (filter.from() != null && filter.to() != null && filter.from().isAfter(filter.to())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_RANGE", "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
        }
        var sql = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (filter.search() != null && !filter.search().isBlank()) {
            sql.append("""
                 AND LOCATE(LOWER(?),LOWER(CONCAT_WS(' ', short_code,receipt_code,apartment_code,current_apartment_code,payer_name,content)))>0
                """);
            args.add(filter.search().strip());
        }
        if (filter.kind() != null) {
            sql.append(filter.kind() == Kind.FEE ? " AND charge_id IS NOT NULL" : " AND campaign_id IS NOT NULL");
        }
        if (filter.method() != null) {
            sql.append(" AND method=?");
            args.add(filter.method().name());
        }
        if (filter.from() != null) {
            sql.append(" AND received_at>=?");
            args.add(Timestamp.from(filter.from().atStartOfDay(VIETNAM).toInstant()));
        }
        if (filter.to() != null) {
            sql.append(" AND received_at<?");
            args.add(Timestamp.from(filter.to().plusDays(1).atStartOfDay(VIETNAM).toInstant()));
        }
        return new Criteria(sql.toString(), args);
    }

    private PaymentRow map(ResultSet rs, int index) throws SQLException {
        String method = rs.getString("method");
        return new PaymentRow(rs.getString("id"), rs.getString("receipt_code"), rs.getString("short_code"), rs.getString("charge_id"),
            rs.getString("campaign_id"), rs.getString("apartment_id"), rs.getString("apartment_code"), rs.getString("current_apartment_code"),
            rs.getString("payer_name"), rs.getString("content"), rs.getString("month"), rs.getString("amount"),
            rs.getTimestamp("received_at").toInstant(), method == null ? null : Method.valueOf(method),
            rs.getString("collector"), rs.getString("note"), rs.getBoolean("reversed"));
    }

    public enum Kind { FEE, CONTRIBUTION }
    public enum Method { CASH, TRANSFER }
    private record Criteria(String sql, List<Object> args) {}
    public record Filter(String search, Kind kind, Method method, LocalDate from, LocalDate to) {}
    public record PaymentRow(String id, String receiptCode, String shortCode, String chargeId, String campaignId, String apartmentId,
        String apartmentCode, String currentApartmentCode, String payerName, String content, String month, String amount, Instant receivedAt,
        Method method, String collector, String note, boolean reversed) {}
    public record ChargeBalance(String amount, String paid, String balance) {}
    public record Detail(PaymentRow payment, ChargeBalance charge, PageResult<PaymentRow> history) {}
}
