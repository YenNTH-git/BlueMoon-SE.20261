package vn.edu.hust.bluemoon.billing.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.hust.bluemoon.common.dto.CsvDocument;
import vn.edu.hust.bluemoon.common.dto.PageResult;

@Service
public class ReportingService {
    private static final String EFFECTIVE = "NOT EXISTS (SELECT 1 FROM payment_reversals r WHERE r.payment_id=p.id)";
    private static final String CHARGES = """
        SELECT c.id,b.billing_month,a.code AS apartmentCode,c.fee_name_snapshot AS feeName,
          d.amount,d.paid,d.balance,c.fee_type_id AS feeTypeId
        FROM mandatory_charge_debt d JOIN charges c ON c.id=d.charge_id
        JOIN billing_periods b ON b.id=c.period_id JOIN apartments a ON a.id=c.apartment_id
        """;
    private static final String SUMMARY = "SELECT COALESCE(SUM(amount),0) AS amount, COALESCE(SUM(paid),0) AS paid,"
        + " COALESCE(SUM(balance),0) AS balance";

    private final JdbcTemplate jdbc;
    private final CampaignService campaigns;
    private final TransactionHistoryService history;

    public ReportingService(JdbcTemplate jdbc, CampaignService campaigns, TransactionHistoryService history) {
        this.jdbc = jdbc;
        this.campaigns = campaigns;
        this.history = history;
    }

    @Transactional
    public Object dashboard(boolean admin, YearMonth requestedMonth) {
        campaigns.expireCampaigns();
        long openFunds = jdbc.queryForObject("SELECT COUNT(*) FROM campaigns WHERE status='OPEN'", Long.class);
        LocalDate today = LocalDate.now(TransactionHistoryService.VIETNAM);
        if (admin) {
            YearMonth month = requestedMonth == null ? YearMonth.from(today) : requestedMonth;
            var rows = jdbc.query("""
                SELECT DATE_FORMAT(b.billing_month,'%Y-%m') AS month, COALESCE(SUM(c.amount),0) AS amount,
                  COALESCE(SUM(c.paid),0) AS paid, COALESCE(SUM(c.balance),0) AS balance
                FROM (SELECT billing_month FROM billing_periods ORDER BY billing_month DESC LIMIT 12) b
                LEFT JOIN (%s) c ON c.billing_month=b.billing_month
                GROUP BY b.billing_month ORDER BY b.billing_month
                """.replace("%s", CHARGES), (rs, index) -> new Monthly(rs.getString("month"),
                    totals(rs.getBigDecimal("amount"), rs.getBigDecimal("paid"), rs.getBigDecimal("balance"))));
            return new AdminDashboard(month.toString(), residency(), summary(new FeeFilter(month, null, null)),
                rows, openFunds, history.list(new TransactionHistoryService.Filter(null, null, null, null, null), 0, 5).items());
        }
        var money = jdbc.queryForMap("""
            SELECT COUNT(*) AS transactionCount,
              COALESCE(SUM(CASE WHEN p.charge_id IS NOT NULL THEN p.amount END),0) AS fee,
              COALESCE(SUM(CASE WHEN p.campaign_id IS NOT NULL THEN p.amount END),0) AS contribution
            FROM payments p WHERE p.received_at>=? AND p.received_at<? AND
            """ + EFFECTIVE, Timestamp.from(today.atStartOfDay(TransactionHistoryService.VIETNAM).toInstant()),
            Timestamp.from(today.plusDays(1).atStartOfDay(TransactionHistoryService.VIETNAM).toInstant()));
        var debt = jdbc.queryForMap("""
            SELECT COUNT(*) AS debtorCount, COALESCE(SUM(debt),0) AS debt FROM (
              SELECT apartmentCode, SUM(balance) AS debt FROM (%s) c
              GROUP BY apartmentCode HAVING SUM(balance)>0
            ) debtor
            """.formatted(CHARGES));
        return new CashierDashboard(today, money.get("fee").toString(), money.get("contribution").toString(),
            ((Number) money.get("transactionCount")).longValue(), ((Number) debt.get("debtorCount")).longValue(),
            debt.get("debt").toString(), openFunds);
    }

    @Transactional(readOnly = true)
    public FeeReport fees(FeeFilter filter, int page, int size) {
        var request = PageResult.request(page, size);
        Criteria criteria = feeCriteria(filter);
        String from = " FROM (" + CHARGES + ") c" + criteria.sql();
        long total = jdbc.queryForObject("SELECT COUNT(*)" + from, Long.class, criteria.args().toArray());
        var args = new ArrayList<>(criteria.args());
        args.add(size);
        args.add(request.getOffset());
        var rows = jdbc.query(feeColumns() + from + " ORDER BY billing_month DESC,id LIMIT ? OFFSET ?",
            (rs, index) -> new FeeRow(rs.getString("id"), rs.getString("month"), rs.getString("apartmentCode"),
                rs.getString("feeName"), rs.getString("amount"), rs.getString("paid"), rs.getString("balance")),
            args.toArray());
        return new FeeReport(summary(filter), new PageResult<>(rows, page, size, total));
    }

    @Transactional
    public List<Fund> funds() {
        campaigns.expireCampaigns();
        return jdbc.query("""
            SELECT g.id,g.title,g.target,g.status,g.end_on,
              COALESCE(SUM(p.amount),0) AS received,COUNT(p.id) AS transactions
            FROM campaigns g LEFT JOIN payments p ON p.campaign_id=g.id AND %s
            GROUP BY g.id,g.title,g.target,g.status,g.end_on ORDER BY g.id DESC
            """.formatted(EFFECTIVE), (rs, index) -> new Fund(rs.getString("id"), rs.getString("title"),
                rs.getString("target"), rs.getString("received"), rs.getLong("transactions"),
                rs.getString("status"), rs.getObject("end_on", LocalDate.class)));
    }

    @Transactional(readOnly = true)
    public Residency residency() {
        var homes = jdbc.queryForMap("""
            SELECT COUNT(*) AS apartments, COUNT(CASE WHEN occupancy_status='OCCUPIED' THEN 1 END) AS occupied,
              COUNT(CASE WHEN occupancy_status='VACANT' THEN 1 END) AS vacant,
              COUNT(CASE WHEN occupancy_status IS NULL THEN 1 END) AS review
            FROM apartments
            """);
        var people = jdbc.queryForMap("""
            SELECT COUNT(*) AS residents,
              COUNT(CASE WHEN residency_type='PERMANENT' THEN 1 END) AS permanent,
              COUNT(CASE WHEN residency_type='TEMPORARY' THEN 1 END) AS temporary,
              COUNT(CASE WHEN verification_status='VERIFIED' THEN 1 END) AS verified,
              COUNT(CASE WHEN verification_status='PENDING' THEN 1 END) AS pending,
              COUNT(CASE WHEN verification_status IS NULL THEN 1 END) AS unclassified,
              COUNT(CASE WHEN s.effective_status='TEMP_STAY' THEN 1 END) AS temporaryStay,
              COUNT(CASE WHEN s.effective_status='TEMP_ABSENCE' THEN 1 END) AS temporaryAbsence
            FROM residents r JOIN households h ON h.id=r.household_id
              JOIN resident_effective_status s ON s.resident_id=r.id
            WHERE r.deleted_at IS NULL AND h.ended_on IS NULL AND s.effective_status <> 'DEPARTURE'
            """);
        return new Residency(count(homes, "apartments"), count(homes, "occupied"), count(homes, "vacant"),
            count(homes, "review"), count(people, "residents"), count(people, "permanent"),
            count(people, "temporary"), count(people, "verified"), count(people, "pending"), count(people, "unclassified"),
            count(people, "temporaryStay"), count(people, "temporaryAbsence"));
    }

    @Transactional
    public CsvDocument export(ReportKind kind, FeeFilter filter) {
        var csv = new CsvDocument();
        switch (kind) {
            case FEES -> {
                csv.row("Phạm vi", "Các khoản khớp bộ lọc", "Kỳ", filter.month(), "Mã căn", filter.apartmentCode(), "ID phí", filter.feeTypeId());
                csv.row("Kỳ", "Mã căn", "Loại phí", "Phải thu (VND)", "Đã thu (VND)", "Còn lại (VND)");
                Criteria criteria = feeCriteria(filter);
                jdbc.query(feeColumns() + " FROM (" + CHARGES + ") c" + criteria.sql()
                    + " ORDER BY billing_month DESC,id", rs -> {
                        csv.row(rs.getString("month"), rs.getString("apartmentCode"), rs.getString("feeName"),
                            rs.getBigDecimal("amount"), rs.getBigDecimal("paid"), rs.getBigDecimal("balance"));
                    }, criteria.args().toArray());
            }
            case CAMPAIGNS -> {
                csv.row("Phạm vi", "Tất cả quỹ");
                csv.row("Quỹ", "Mục tiêu (VND)", "Đã nhận (VND)", "Số lượt", "Trạng thái", "Ngày kết thúc");
                for (Fund fund : funds()) {
                    csv.row(fund.title(), fund.target(), fund.received(), fund.transactions(),
                        "OPEN".equals(fund.status()) ? "Đang mở" : "Đã đóng", fund.endOn());
                }
            }
            case RESIDENCY -> {
                Residency data = residency();
                csv.row("Phạm vi", "Căn và nhân khẩu hiện hành");
                csv.row("Tổng căn", "Đang ở", "Trống", "Cần rà soát", "Nhân khẩu", "Thường trú", "Tạm trú",
                    "Đã xác minh", "Chờ xác minh", "Thiếu dữ liệu xác minh", "Đợt tạm trú hiệu lực", "Đợt tạm vắng hiệu lực");
                csv.row(data.apartments(), data.occupied(), data.vacant(), data.review(), data.residents(), data.permanent(),
                    data.temporary(), data.verified(), data.pending(), data.unclassified(), data.temporaryStay(), data.temporaryAbsence());
            }
        }
        return csv;
    }

    private String feeColumns() {
        return "SELECT id,DATE_FORMAT(billing_month,'%Y-%m') AS month,apartmentCode,feeName,amount,paid,balance";
    }

    private Totals summary(FeeFilter filter) {
        Criteria criteria = feeCriteria(filter);
        return jdbc.queryForObject(SUMMARY + " FROM (" + CHARGES + ") c" + criteria.sql(),
            (rs, index) -> totals(rs.getBigDecimal("amount"), rs.getBigDecimal("paid"), rs.getBigDecimal("balance")), criteria.args().toArray());
    }

    private Criteria feeCriteria(FeeFilter filter) {
        var where = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (filter.month() != null) {
            where.append(" AND billing_month=?");
            args.add(filter.month().atDay(1));
        }
        if (filter.apartmentCode() != null && !filter.apartmentCode().isBlank()) {
            where.append(" AND apartmentCode=?");
            args.add(filter.apartmentCode().strip());
        }
        if (filter.feeTypeId() != null) {
            where.append(" AND feeTypeId=?");
            args.add(filter.feeTypeId());
        }
        return new Criteria(where.toString(), args);
    }

    private Totals totals(BigDecimal amount, BigDecimal paid, BigDecimal balance) {
        BigDecimal percent = amount.signum() == 0 ? BigDecimal.ZERO
            : paid.multiply(BigDecimal.valueOf(100)).divide(amount, 2, RoundingMode.HALF_UP);
        return new Totals(amount.toPlainString(), paid.toPlainString(), balance.toPlainString(), percent.toPlainString());
    }

    private long count(Map<String, Object> record, String field) {
        return ((Number) record.get(field)).longValue();
    }

    public enum ReportKind { FEES, CAMPAIGNS, RESIDENCY }
    private record Criteria(String sql, List<Object> args) {}
    public record FeeFilter(YearMonth month, String apartmentCode, Long feeTypeId) {}
    public record Totals(String amount, String paid, String balance, String rate) {}
    public record Monthly(String month, Totals totals) {}
    public record FeeRow(String id, String month, String apartmentCode, String feeName, String amount, String paid, String balance) {}
    public record FeeReport(Totals totals, PageResult<FeeRow> detail) {}
    public record Fund(String id, String title, String target, String received, long transactions, String status, LocalDate endOn) {}
    public record Residency(long apartments, long occupied, long vacant, long review, long residents, long permanent,
        long temporary, long verified, long pending, long unclassified, long temporaryStay, long temporaryAbsence) {}
    public record AdminDashboard(String month, Residency residency, Totals fees, List<Monthly> monthly, long openFunds,
        List<TransactionHistoryService.PaymentRow> recent) {}
    public record CashierDashboard(LocalDate today, String feeToday, String contributionToday, long transactionCount,
        long debtorCount, String balance, long openFunds) {}
}
