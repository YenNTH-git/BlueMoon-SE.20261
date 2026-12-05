# Kế hoạch phát triển

Kế hoạch dưới đây là lịch sử Sprint của workbook. Bản BRS 2.0 triển khai theo thứ tự migration → quyền → cư trú → giá/kỳ → thu/quỹ/phiếu → dashboard/báo cáo. Xem [đối chiếu BRS](BRS_GAPS.md) và [tiến độ](PROGRESS.md).

Giữ Sprint 1–4 theo Backlog, trạng thái gốc “Chưa duyệt”. Sprint 0 là hồ sơ thiết kế. Đề xuất 1–2 tuần mỗi Sprint, nhóm chốt theo lịch môn học và năng lực. Mỗi story có đầu việc UI, API/migration và kiểm thử khi thích hợp.

| Sprint | Story theo Backlog | Bàn giao và nghiệm thu |
| --- | --- | --- |
| 0 | Phân tích | Bộ hồ sơ, ma trận truy vết và câu hỏi mở |
| 1 | US01–03, US05–06, US10, US24, TS01 | Scaffold, wrapper, migration tài khoản/hồ sơ. Demo đăng nhập, cấp tài khoản, đổi mật khẩu, tạo căn và người, loại phí, thủ quỹ bị từ chối cấu hình |
| 2 | US07, US11–14, TS04 | Biến động, biểu phí, nháp/chốt, đợt góp và audit. Demo giá kỳ cũ bất biến và chặn kỳ trùng. US14 theo năng lực. AC ghi tiền của US12 chạy đầu cuối ở Sprint 3 |
| 3 | US15, US17, US19–20, TS03 | Sổ thu từng phần, thu góp, số dư, tra cứu, mã thao tác và backup/restore thử. Demo thu 100.000 từ 300.000, gửi lặp, còn 200.000 |
| 4 | US04, US08–09, US16, US18, US21–23, TS02, TS05–07 | Báo cáo bắt buộc và tự nguyện, kiểm soát dữ liệu. Ưu tiên Must, rồi hồ sơ, xuất, biên nhận, đảo và Could US23 theo năng lực. US21-AC02 phụ thuộc thao tác đảo của US18, cần review nếu lùi US18 |
| Sau v1 | US25–27 | Chốt giá xe, nguồn tiện ích và quyền theo căn trước khi ước lượng |

- Dùng Product Backlog → Sprint Backlog → Todo → Review → Done theo chương 3. Mỗi issue ghi story, AC, người phụ trách, phụ thuộc và bằng chứng. Chốt phân công khi Planning, tổ chức Review và Retrospective cuối Sprint.
- Unit test công thức, ngày hiệu lực, làm tròn. Test tích hợp MySQL cho unique, rollback, gửi lặp, hai người thu đồng thời. Test API cho phiên hết hạn, quyền và DTO. Test UI cho lỗi mạng, danh sách rỗng, kích thước nhỏ và luồng demo.
- Done khi AC có bằng chứng chạy, người khác review, build/test và migration trên DB sạch đạt. Khi thiếu AC, ghi trạng thái và lý do.
- Gói bảo vệ gồm seed giả, hướng dẫn chạy, quyền, bằng chứng test và demo đăng nhập → tạo căn/biểu phí → chốt kỳ → thu từng phần và thu góp → báo cáo → kiểm tra từ chối quyền.

## Phân công review Sprint 1

Tạm chia theo khối lượng 3–4–3. `YenNTH-git` rà soát tài khoản, mật khẩu và quyền. `ogneyu` rà soát căn hộ, liên kết hộ và nhân khẩu. `mintruccute` rà soát danh mục phí, dữ liệu kỳ chốt và các ca nghiệm thu liên quan. Đây là phân công review dự kiến. Khi thành viên thứ tư chấp nhận lời mời, nhóm phân bổ lại các phần review và đầu việc còn mở dựa trên khối lượng thực tế.
