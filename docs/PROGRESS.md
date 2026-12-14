# Tiến độ BlueMoon

## 14/12/2026 · Nền banner Tổng quan

- Dùng ảnh nền hành tinh cho Admin và Thủ quỹ. Khung banner chỉ lấy phần ảnh bên trong lề trắng. Vite build đạt. Edge kiểm tra hiển thị ở 320, 390, 768 và 1680 px với phiên mô phỏng của ba vai trò.

## 14/12/2026 · Giao diện đăng nhập

- Màn đăng nhập dùng ảnh nền chung cư theo mẫu và logo trong suốt. Bổ sung hướng dẫn liên hệ Ban quản trị khi quên mật khẩu và giữ đường dẫn đăng ký thủ quỹ.
- Vite build đạt. Edge kiểm tra bố cục ở 1672, 390 và 320 px, thao tác hiện/ẩn mật khẩu bằng bàn phím, hướng dẫn quên mật khẩu và đường dẫn đăng ký. API local trả HTTP 401 và giao diện hiện lỗi khi dùng thông tin không hợp lệ. Kiểm tra chuyển hướng ADMIN, CASHIER và USER dùng phiên mô phỏng.

## 14/12/2026 · Đồng bộ tài liệu với V23

- Rà soát tài liệu so với migration V1–V23, controller và `SecurityConfig` trên `main` tại `2d5889d`. Chỉ sửa tài liệu, không đổi code.
- ERD trong DATABASE, README_DATABASE và SMART_DATABASE_DESIGN được vẽ lại từ khóa ngoại V1–V23, bổ sung `household_vehicles`, ba bảng cổng chủ hộ và `apartment_code_history`. API.md bổ sung 24 endpoint của xe, thu hộ, cổng chủ hộ và đăng ký thủ quỹ.
- README và README_DATABASE trỏ demo, launcher và seed về V23. Ma trận quyền có thêm USER. REQUIREMENTS ghi US25–27 giữ ưu tiên gốc và phần mở rộng đã triển khai. Các báo cáo trước V22 có ghi chú lịch sử.
- Kiểm tra liên kết nội bộ và anchor trong README và `docs/` đạt, trừ năm liên kết tới tài liệu gốc không đưa vào Git. Chưa render ERD bằng mermaid-cli. `tests/smart_db_smoke.py` vẫn khóa ở V17, để cập nhật riêng.

## 14/12/2026 · Số liệu tòa A theo đề

- V23 lưu số liệu tòa A theo đề: ngã tư Văn Phú, khởi công 2021, hoàn thành 2023, khu đất 450 m², 30 tầng gồm 1 tầng kiot, 4 tầng đế, 24 tầng nhà ở và 1 tầng penthouse. `apartments.floor_zone` suy từ tầng. Trigger và API chặn căn hoặc tổng diện tích một tầng vượt 450 m². View `building_floor_usage` báo diện tích đã dùng theo tầng.
- Seed demo đặt 72 căn trên 24 tầng nhà ở (3 căn mỗi tầng) và một penthouse 380 m² ở tầng 30. Tầng 1–5 không có hộ cư trú. QL đổi sang 7.000 đ/m²/tháng theo diện tích, DV giữ 4.500 rồi 5.000 đ/m²/tháng.
- Kiểm thử trên MySQL 8.0.46 cô lập, cổng 33342. Maven Wrapper package kèm unit test và Vite build đạt. Flyway V1→V23 và Hibernate validate đạt. Seed nạp 73 căn, 64 có người, 8 trống, 1 cần rà soát, 66 hộ, 195 nhân khẩu, 384 khoản phải thu và 350 phiếu (266 PT, 84 DG). Seed phương tiện thêm 3 khoản, tổng 2.680.000 đồng.
- Trigger chặn căn 460 m², chặn thêm 200 m² vào tầng 26 và chặn sửa A-601 lên 300 m². API trả `VALIDATION_ERROR` cho 451 m², `FLOOR_AREA_EXCEEDS_SITE` kèm diện tích còn trống, và vẫn trả `DUPLICATE_APARTMENT_CODE` khi trùng mã. Trên schema sạch, smoke P0.1–P0.4, BRS billing, housing/accounts, payments/campaigns, history/reporting, US26 và US27 đạt. `tests/smart_db_smoke.py` còn khóa ở V17 nên không chạy.
- Bản V23 đầu tiên dùng `CREATE OR REPLACE VIEW`, cần quyền DROP mà tài khoản migration không có, nên dừng giữa chừng trên schema demo. Bản sửa tạo view bằng `CREATE SQL SECURITY INVOKER VIEW` như V10–V17. Đã chạy lại với đúng bộ quyền của `Setup-BlueMoonMySql.ps1`: Flyway V1→V23, health UP và seed đạt. Schema demo đã chạy dở V23 cần dựng lại bằng `New-BlueMoonDemo.ps1 -Recreate`.

## 14/12/2026 · Tòa A, 30 tầng

- V22 chuyển căn về tòa A, giữ cùng tầng và lưu đối chiếu 48 mã đổi trong bản demo V21. Kiểm tra bản nâng cấp xác nhận giữ đủ 72 căn, 378 khoản, 341 phiếu và giá trị giao dịch. Giao dịch tra cứu theo mã mới, phiếu cũ giữ mã lúc thu.
- Seed mới có 72 căn trên đủ 30 tầng tòa A. Form đăng ký thủ quỹ hiển thị Tòa A và máy chủ tự gán, kể cả yêu cầu chỉ có email. Edge xác nhận bộ lọc tầng 30 và luồng đăng ký, duyệt, đăng nhập.
- Maven Wrapper package, Vite production build và Flyway V22 trên MySQL 8.4.13 cô lập đạt. Smoke cư trú, tài khoản, phí và phiếu P0.2–P0.4, US25–US27, đăng ký thủ quỹ và Smart UI Preview S2–S8 đạt. Kiểm tra chỉ đọc xác nhận schema demo local có 72 căn đủ điều kiện về tầng và sức chứa. Chưa áp dụng V22 lên schema demo của người dùng.

## 14/12/2026 · Đăng ký thủ quỹ

- Nối màn đăng ký và duyệt vào API thật. Ứng viên chọn tòa và tự đặt mật khẩu. ADMIN duyệt để tạo CASHIER hoặc từ chối có lý do. V21 lưu BCrypt khi chờ, dùng V13 để tạo tài khoản và phân công tòa, rồi dọn hash khỏi yêu cầu.
- Maven Wrapper package và Vite production build đạt. Flyway áp dụng V1–V21 trên MySQL 8.4.13 cô lập. Smoke đăng ký đạt cho CSRF, phân quyền, dữ liệu trùng và không hợp lệ, chặn đăng nhập trước khi duyệt, đăng nhập sau khi duyệt, đổi mật khẩu và từ chối. Kiểm tra MySQL xác nhận đúng liên kết tòa và không còn hash ở các yêu cầu đã xử lý.
- Edge kiểm tra gửi yêu cầu từ trang đăng nhập, ADMIN duyệt và CASHIER đăng nhập bằng mật khẩu đã chọn. Smoke P0.4 và US27 đạt. Yêu cầu cũ thiếu mật khẩu có thể từ chối để gửi lại. Chưa áp dụng V21 lên database dùng chung.

## 13/12/2026 · Cổng chủ hộ US27

- V20 thêm role USER và liên kết một tài khoản chủ hộ mỗi căn. Chủ hộ xem căn và thành viên, khoản phải đóng, giao dịch, quỹ đang mở và tài khoản cá nhân. ADMIN cấp hoặc khóa tài khoản, duyệt nhân khẩu ở tab Chờ xác minh và xử lý phản ánh.
- Maven Wrapper package, Vite production build và Flyway V1–V20 trên MySQL 8.4.13 cô lập đạt. Smoke US27 đạt AC01/AC02, phạm vi hai căn, hạn chế chọn Chủ hộ, duyệt một lần, công nợ và giao dịch của đúng hộ, khóa tài khoản và đổi mật khẩu.
- Edge kiểm tra cấp tài khoản bằng giao diện, đăng nhập chủ hộ, gửi và duyệt nhân khẩu, gửi và từ chối phản ánh, điều hướng các màn của USER. Smoke hồi quy US25, US26, P0.2, P0.3 và P0.4 đạt. Chưa chạy V20 trên database dùng chung.
- Màn Nhân khẩu của ADMIN hiển thị số yêu cầu chờ duyệt và lối mở danh sách. Danh sách có nút tải lại. Edge với phản hồi API mô phỏng kiểm tra lối vào, tải lại và thông báo sau khi USER gửi thành công. Vite production build đạt.

## 13/12/2026 · Thu hộ điện, nước, internet US26

- CASHIER thêm khoản theo căn, kỳ và dịch vụ từ màn **Khoản phải thu**. V19 bổ sung ba loại phí nhập tay. ADMIN xem công nợ và quản lý kỳ. Khoản thu hộ theo luồng thu tiền và phiếu hiện có.
- Maven Wrapper package trong thư mục build cô lập và Vite production build đạt. Flyway áp dụng V1–V19 trên MySQL 8.4.13 cô lập. Smoke US26 đạt AC01/AC02 với vai trò CASHIER, kiểm tra khoản trùng, căn trống, kỳ chưa lập hoặc đã chốt, giữ khoản khi lập lại kỳ, thanh toán và phiếu thu.
- Edge kiểm tra ADMIN chỉ đọc, CASHIER thêm tiền nước và mở form thu tiền ngay trên khoản vừa lưu. Smoke US25, P0.2 và P0.3 đạt. Chưa áp dụng migration lên database dùng chung.

## 13/12/2026 · Đăng ký xe và phí gửi xe US25

- Bổ sung `scripts/seed-vehicle-demo.sql` cho schema đã nạp dữ liệu demo và chạy V18. Thử nạp và chạy lại trên MySQL cô lập. Xác nhận 6 xe, 3 khoản phải thu tổng 2.680.000 đồng và giữ nguyên 341 giao dịch có sẵn. API đọc đúng số xe và khoản phải thu của hai căn mẫu.

- Nhánh `codex/vehicle-parking-fees` bổ sung chức năng ADMIN đăng ký biển số duy nhất theo chủ hộ hiện hành. V18 thêm phí ô tô 1.200.000 đồng/xe/tháng và phí xe máy 70.000 đồng/xe/tháng. Phát sinh theo số xe của đúng hộ và lưu số lượng, đơn giá trong snapshot kỳ.
- Maven Wrapper package và Vite build đạt. Flyway áp dụng V1–V18 trên MySQL 8.4.13 cô lập. Smoke P0.2 đạt cho các luồng diện tích, giá cố định, thông báo, chốt kỳ và công nợ có sẵn.
- Smoke US25 đạt cho phân quyền, biển số trùng sau chuẩn hóa, căn không có chủ hộ, giá ban đầu và số lượng. Hai ô tô ra 2.400.000 đồng và ba xe máy ra 210.000 đồng; thêm xe chỉ ảnh hưởng khoản của kỳ sau. Hộ mới tại cùng căn không nhận phí xe của hộ cũ. Edge headless kiểm tra ADMIN đăng ký xe và thấy cả hai đơn giá.
- Chưa triển khai V18 trên database dùng chung. Chưa có thao tác ngừng đăng ký hoặc chuyển xe sang hộ khác trong đợt này.

## 08/12/2026 · Tích hợp PR #5 vào Smart UI

- Giữ bảng, trạng thái và phiếu A4 của Smart UI. `shortCode` được ưu tiên ở giao dịch, Dashboard, phiếu, lịch sử khoản/quỹ, kết quả thu và phục hồi; `receiptCode` vẫn phục vụ tra cứu và tương thích. CSV dùng mã ngắn khi có. Smart UI Preview mô phỏng mã hiển thị và mã thao tác riêng.
- Maven Wrapper và Vite production build đạt. Trên MySQL 26.10 cô lập cổng 33352, schema `p03_short_code_merge` lên V17 từ schema sạch. Smoke qua API thật đạt health, đăng nhập ADMIN/CASHIER, tìm PT/DG và mã cũ, đối chiếu CSV và phục hồi kể cả rollback. BRS, P0.3 và P0.4 trên Chrome đạt các luồng desktop/mobile, phiếu A4 một trang và phục hồi khi mất phản hồi hoặc đổi mật khẩu. Smart UI Preview đạt lại luồng S2–S8.
- Launcher đối chiếu hồ sơ, PID và thời điểm chạy trước khi dừng. Kiểm thử với tiến trình Node khác giữ cổng và metadata PID cũ đều bảo toàn tiến trình ngoài BlueMoon. Hồ sơ `smart` dùng schema đã có, kiểm V17 rồi tắt Flyway; mật khẩu do người dùng nhập qua dấu nhắc ẩn và lưu DPAPI ngoài Git. Ca khởi động với V17 đã chạy trên schema kiểm thử, giữ nguyên `bluemoon_smart_demo`.

## 08/12/2026 · Smart UI S2–S8

- Smart UI Preview chạy riêng tại `http://127.0.0.1:15208/`. Các màn đăng ký, duyệt, phân công, hồ sơ căn, thu phí, Dashboard, giao dịch và phiếu dùng chung dữ liệu mô phỏng trong trình duyệt. Thông tin tài khoản mẫu được tạo riêng trong phiên preview theo trình duyệt.
- Playwright trên Chrome 158.0.8127.108 đạt các luồng đăng ký → duyệt → đăng nhập → tra căn → chốt kỳ và thu một phần/thu đủ, kiểm mã từ chối, phạm vi một/nhiều tòa, Dashboard, gửi cùng UUID, phục hồi, góp, tìm kiếm/CSV và phiếu A4. Đã kiểm drawer, focus và cuộn ngang toàn trang ở 390, 768, 1024, 1440, 1920 px. Bộ ảnh trước/sau và báo cáo nằm ở `.local/smart-ui-preview/ui-s8/index.html`.
- Build production Vite đạt và không chứa dữ liệu/tài khoản mock hoặc đường dẫn điều phối đăng ký của adapter. Kiểm thử UI dùng dữ liệu mô phỏng. Chưa có hợp đồng Backend mới xác nhận các nghiệp vụ Smart UI ở môi trường thật. [Hướng dẫn và báo cáo](SMART_UI_TEST_REPORT.md) · [Bàn giao nhu cầu API](SMART_UI_API_REQUIREMENTS.md)
- Hồi quy bản production qua fixture UI.8 đạt với 127 ảnh, không lỗi JavaScript hoặc cuộn ngang toàn trang. Kiểm quyền qua route, cuộn bảng bằng bàn phím, reduced motion, phục hồi focus, loading/lỗi/thử lại/rỗng và hai bản in A4 một trang. Báo cáo ở `.local/smart-ui-preview/production-regression/results.json`.

## 08/12/2026 · UI-S1 audit và điều hướng theo vai trò

- Sidebar ADMIN làm rõ Hộ gia đình và nhân khẩu, Danh mục và biểu phí, Quản lý thủ quỹ. CASHIER có một cụm tra căn và nghiệp vụ thu. Cả hai truy cập đổi mật khẩu từ Tài khoản cá nhân hoặc đường dẫn cũ. Giữ thẻ dashboard, deep link và kiểm tra role ở route.
- Build production Vite đạt. Chrome 158.0.8127.108 qua Playwright với API giả lập chạy ADMIN, CASHIER và khách ở 390, 768, 1024, 1440 và 1920 px. Kiểm tra nhãn/thứ tự menu, Enter/Escape và trả focus, đường dẫn hai vai trò và chặn/chuyển hướng năm route ADMIN. Có 19 ảnh, không lỗi JavaScript hoặc cuộn ngang toàn trang. Preview và báo cáo ở `.local/smart-ui-preview/ui-s1/`.
- [Nhật ký Smart UI](SMART_UI_CHANGELOG.md) và [nhu cầu hợp đồng API](SMART_UI_API_REQUIREMENTS.md) đã sẵn sàng để nghiệm thu UI-S1. Chưa có `SMART_DATA_CONTRACT.md` trong workspace hoặc nhánh Smart Database trong các ref local. Các nghiệp vụ mới và ca E2E trên Backend thật chưa được nghiệm thu ở checkpoint này.

## 08/12/2026 · Tinh chỉnh nhận diện Dashboard

- Khôi phục sidebar navy, banner mặt trăng và thẻ phân hệ theo ảnh baseline UI.1. ADMIN có 11 thẻ, CASHIER có 6 thẻ theo quyền hiện hành. Lưới có 5 cột ở 1440 px, 4 cột ở 1280 px, 3 cột ở 820 px và 2 cột ở 390/320 px.
- Dashboard ADMIN giữ bốn KPI theo kỳ và biểu đồ thanh ngang theo các kỳ API trả về. Bổ sung donut đã thu/còn lại theo kỳ đang chọn. Đặt cư trú và quỹ cạnh trạng thái hệ thống trên desktop. Dashboard CASHIER giữ số thu hôm nay và lối vào thao tác thu.
- Build Vite đạt. Chrome 158.0.8127.108 với API giả lập xác nhận UI-AC03/04/05/12 trong phạm vi Dashboard, gồm đổi kỳ và số liệu tương ứng, tải/rỗng/lỗi, thử lại kết nối, focus drawer và thẻ phân hệ. Ảnh bàn giao lưu tại `.local/ui-preview/dashboard-brand-release/`. Lượt này chỉ kiểm frontend bằng fixture, chưa nghiệm thu AC nghiệp vụ trên API thật.
- Bộ hồi quy UI.8 với cùng trình duyệt tạo 127 ảnh, không có lỗi JavaScript hoặc cuộn ngang toàn trang. Phiếu thu và thông báo nháp mẫu đạt một trang A4. Sau bước tinh chỉnh độ tương phản banner, build và bộ kiểm tra Dashboard ở cả năm viewport đạt lại.

## 08/12/2026 · UI.8 hồi quy và bàn giao local

- Build Vite đạt. Edge 158.0.4370.45 có 127 ảnh fixture ở 320–1440 px và Chrome 158.0.8127.89 có 39 ảnh ở 390 px. Không có lỗi JavaScript hay cuộn ngang toàn trang. Kiểm drawer bằng bàn phím và backdrop, cuộn bảng, reduced motion và trạng thái tải/lỗi/thử lại/rỗng. 98 màn hoặc trạng thái đối chiếu được với ảnh UI.1 trong `.local/ui-preview/comparison.html`.
- Edge smoke BRS, P0.1, P0.3 và P0.4 đạt với JAR P0.4 có sẵn và MySQL kiểm thử riêng trên cổng 33329. Flyway và bootstrap tắt. Smoke ghi dữ liệu mẫu qua API, giữ nguyên mã Backend, schema, migration và seed. Ca kiểm kỳ thu thật xác nhận nháp, chốt, tải CSV và thông báo chính thức một trang A4; chưa chạy nguyên bộ P0.2 phụ thuộc fixture tiền đề riêng.
- Website nghiệm thu tại `http://127.0.0.1:15201/` với dữ liệu demo cô lập. Tài khoản thử của hai vai trò đã được xác minh, thông tin truy cập lưu trong tệp local bỏ qua bởi Git. Nhánh `feat/ui-redesign` giữ các checkpoint local.

## 08/12/2026 · UI.7 tài khoản và chứng từ

- Đồng bộ đăng nhập, hồ sơ, đổi mật khẩu và vòng đời tài khoản. Tách quy tắc in A4 cho phiếu thu và thông báo, ẩn phần giao diện không thuộc chứng từ.
- Build Vite và Edge fixture đạt, lưu 37 ảnh và hai PDF một trang tại `.local/ui-preview/ui-7/`. Smoke P0.4 đạt trên JAR P0.4 có sẵn và MySQL cô lập `p04_demo`, Flyway tắt. Kiểm keyboard, hồ sơ, đổi mật khẩu, khôi phục giao dịch và khóa tài khoản mẫu. Demo BRS cũ thiếu thao tác đọc chi tiết tài khoản của P0.4, nên không dùng làm môi trường nghiệm thu giai đoạn này.

## 08/12/2026 · UI.6 giao dịch, đóng góp và báo cáo

- Thống nhất bảng số tiền/giao dịch/quỹ, trạng thái giao dịch lịch sử, nhóm chọn báo cáo và bộ lọc/CSV. Đưa biểu mẫu ghi góp vào đầu vùng thao tác, giữ bước tra căn và xem lại.
- Build và smoke Edge 390 × 844 fixture đạt, gồm tra căn/xem lại góp và điều hướng báo cáo. Lưu 35 ảnh tại `.local/ui-preview/ui-6/`. Smoke API thật qua Vite trên demo MySQL cô lập đạt đăng nhập và duyệt 12 route ADMIN, 7 route CASHIER, với thao tác nghiệp vụ chỉ đọc.

## 08/12/2026 · UI.5 biểu phí, kỳ thu và thu phí

- Làm rõ đơn giá và trạng thái kỳ, tách số tổng theo kỳ, đưa căn/dư/thao tác vào đầu bảng khoản phải thu. Bước xem lại thu hiển thị số tiền, người nộp, phương thức, trạng thái và focus riêng. Panel phục hồi luôn hiển thị khi có mã chờ.
- Build và smoke Edge 390 × 844 fixture đạt, gồm xem đơn giá, thông báo nháp, đường dẫn công nợ, bước nhập/xem lại thu và panel có UUID mẫu. Lưu 34 ảnh tại `.local/ui-preview/ui-5/`.

## 08/12/2026 · UI.4 cư trú

- Chuẩn hóa bảng và trạng thái ở Căn hộ, Nhân khẩu, Hộ gia đình và lịch sử cư trú. Form và chi tiết đưa focus vào tiêu đề khi mở, trả focus khi đóng.
- Build và smoke Edge 390 × 844 với fixture đạt, gồm mở thành viên hộ, lịch sử rỗng và mở/hủy form căn hộ. Lưu 34 ảnh tại `.local/ui-preview/ui-4/`.

## 08/12/2026 · UI.3 tổng quan theo vai trò

- Đưa số thu theo kỳ và cư trú lên đầu Tổng quan ADMIN, giữ số thu trong ngày và lối vào tác vụ cho CASHIER. Biểu đồ có giá trị tỷ lệ đọc được, hệ thống có trạng thái và nút kiểm tra lại.
- Build Vite và smoke Edge 390 × 844 với fixture đạt. Lưu 32 ảnh tại `.local/ui-preview/ui-3/` để so sánh.

## 08/12/2026 · UI.2 nền tảng giao diện

- Thêm token CSS, khung điều hướng, drawer bàn phím, skip link, trạng thái tải/rỗng/lỗi và vùng bảng cuộn có tên. Giữ phần lọc, phân trang, payload và trợ năng nhãn trường.
- Build Vite đạt. Edge 390 × 844 chạy smoke fixture hai vai trò và khách, lưu 32 ảnh ở `.local/ui-preview/ui-2/`. Enter chuyển focus vào drawer; Escape trả về nút mở. Năm route quản trị giữ hành vi chặn/chuyển hướng với CASHIER. Smoke này không ghi DB.

## 08/12/2026 · UI.1 audit và Design System

- Baseline `feat/ui-redesign` tại `c57a81e`. Build Vite từ mã hiện hành và chạy Edge 158 / Playwright 1.65.2 trên loopback với dữ liệu giả lập. Đã kiểm tra đủ route của hai vai trò và màn khách ở bốn viewport; lưu 98 ảnh và hai PDF mẫu ở local. Không có lỗi JavaScript trong lượt audit. Không chạy ca ghi dữ liệu, API thật hoặc nghiệm thu nghiệp vụ.
- [Audit](UI_UX_AUDIT.md), [Design System](DESIGN_SYSTEM.md), [Hướng dẫn thương hiệu](brand-guidelines.md), [Kế hoạch UI.2–UI.8](UI_IMPLEMENTATION_PLAN.md) và [Tiêu chí UI](UI_ACCEPTANCE_CRITERIA.md) đã sẵn sàng để review. Prototype ba hướng độc lập trong `.local/ui-preview/`. UI.2 chờ chủ dự án duyệt Design System.
## 08/12/2026 · Mã giao dịch ngắn và chạy bằng một lệnh

- Nhánh `feat/short-codes-and-launcher` tách từ `feat/smart-database`. Backend trả `shortCode` (V15) trong mọi DTO giao dịch. Frontend hiển thị `PT2612-0001` thay cho `BM-<uuid>` ở danh sách giao dịch, chi tiết, phiếu in, lịch sử khoản và quỹ, thông báo ghi thu và bảng phục hồi. CSV và tìm kiếm dùng mã ngắn. `receiptCode` và UUID phục hồi được giữ nguyên.
- Thêm `scripts/Start-BlueMoon.ps1`, `Stop-BlueMoon.ps1` và `New-BlueMoonDemo.ps1`. Một lệnh dựng demo hoàn chỉnh: schema, tài khoản MySQL ngẫu nhiên, Flyway, ADMIN, seed và mở web. Một lệnh bật hoặc tắt backend và frontend. Thông tin kết nối lưu trong `.local\` (ngoài Git), mật khẩu mã hóa bằng DPAPI.
- Kiểm thử trên MySQL 8.0.46 cô lập: smoke API P0.1, P0.3 (kể cả rollback), P0.4, BRS billing, BRS payments/campaigns và BRS history/reporting đều đạt. UI smoke BRS, P0.3 và P0.4 chạy trên Edge headless và đều đạt, với màn hình hiển thị mã ngắn. Test API/UI được cập nhật theo hợp đồng `shortCode`. `New-BlueMoonDemo.ps1` dựng demo trong 24 giây. Đã kiểm tra dừng/chạy lại không hỏi gì, chặn chạy trùng cổng, chặn schema không chứa "demo", chặn dựng lại khi thiếu `-Recreate`, `-Recreate` dựng lại 341 phiếu, và `.local` không chứa mật khẩu dạng chữ thường. Phần hỏi thông tin của hồ sơ `default` chưa được thử tương tác.

## 08/12/2026 · Smart Database V12–V17

- Nhánh `feat/smart-database` tạo từ `chore/demo-seed-data`, vì seed demo chưa được merge vào `main`. Thêm 6 migration: tòa nhà (V12), đăng ký và phân công thủ quỹ kèm trigger cấp tài khoản (V13), quan hệ nhân khẩu (V14), mã phiếu ngắn PT/DG (V15), bảo toàn lịch sử biểu phí và kỳ (V16), view hồ sơ căn, công nợ, sổ giao dịch và phạm vi thủ quỹ (V17). Không sửa backend Java hay frontend. Setup script cấp thêm `TRIGGER` và `log_bin_trust_function_creators`.
- Seed demo được viết lại cho V17: 3 tòa, 72 căn, 190 nhân khẩu, 7 tài khoản, 4 yêu cầu đăng ký và 341 phiếu có mã ngắn. Seed có lớp bảo vệ xác nhận tên schema. Thêm công cụ sinh hash mật khẩu demo từ biến môi trường hoặc dấu nhắc ẩn và script reset mật khẩu demo.
- MySQL 8.0.46 cô lập cổng 33341. Flyway V1→V17 trên schema mới đạt. Nâng cấp V11→V17 trên dữ liệu seed cũ giữ nguyên số dòng, tổng tiền, số dư và mã phiếu. `tests/smart_db_smoke.py` đạt 13/13, gồm duyệt đồng thời, rollback và 24 mã phiếu sinh đồng thời. Smoke API P0.1–P0.4 và 4 bộ BRS đạt trên backend V17. P0.2 cần schema sạch vì assert số khoản phát sinh phụ thuộc dữ liệu có sẵn. Đăng nhập bằng mật khẩu demo và ghi thu qua API trên seed đạt. Chi tiết ở [DATABASE_TEST_REPORT.md](DATABASE_TEST_REPORT.md).
- Chưa làm: API backend cho tòa, đăng ký, phân công, quan hệ, mã ngắn và kiểm tra phạm vi CASHIER (xem [SMART_DATA_CONTRACT.md](SMART_DATA_CONTRACT.md)). Chưa kiểm thử UI, chưa kiểm thử MySQL 26.10 và chưa thử backup/restore schema V17. Chưa nâng cấp schema của thành viên nào. Chưa merge; chờ review PR.

## 07/12/2026 · Dữ liệu giả lập demo

- Thêm `scripts/seed-demo.sql` với hồ sơ hư cấu: 24 căn, 21 hộ, 56 nhân khẩu, 9 biến động, 3 thủ quỹ, 2 loại phí, 3 kỳ kèm vấn đề lập kỳ, 118 khoản phải thu có snapshot hộ/đơn vị, 64 lượt thu phí, 3 quỹ và 28 lượt góp, mỗi giao dịch có `payment_operations`. Không thêm migration.
- MySQL 8.0.46 cô lập cổng 33331: backend tại `c57a81e` chạy Flyway V1–V11 trên schema sạch và tạo ADMIN bootstrap, rồi nạp seed bằng `source`. Kỳ 10/2026 phải thu 14.406.500, đã thu 12.296.100; kỳ 11 phải thu 14.358.750, đã thu 7.192.000; kỳ 12 phải thu 15.077.250, đã thu 2.106.000. Chạy lại bị từ chối với lỗi 45000 và không đổi số bản ghi. Bản sửa câu cảnh báo cuối cùng được nạp lại trên schema V1–V11 sạch.
- Kiểm tra API trên dữ liệu seed: ADMIN đọc căn, nhân khẩu, phí, kỳ, khoản thu, quỹ, giao dịch, chi tiết giao dịch, dashboard và ba báo cáo đều HTTP 200. ADMIN đặt lại mật khẩu thủ quỹ mẫu; thủ quỹ thu một khoản chưa thu (201) và góp vào quỹ đang mở (201). Chưa kiểm tra giao diện trên trình duyệt với dữ liệu này.

## 07/12/2026 · P0.4 và tích hợp bàn giao

- P0.4 đối chiếu US01–US04 và TS01. Smoke API và Edge đạt trên MySQL kiểm thử riêng. Bao phủ xác thực, CSRF, phân quyền CASHIER/ADMIN, hồ sơ, kiểm tra dữ liệu, audit, reset và đổi mật khẩu, phiên cũ, khóa/mở khóa, xóa mềm và đối soát giao dịch qua lần đổi mật khẩu. Edge kiểm tra cả thiết bị di động và thao tác bàn phím. AC nghiệp vụ vẫn chờ nhóm duyệt theo workbook.
- Maven Wrapper với Java 17 và Vite production build đạt. Tái lập trên bản clone GitHub mới tại `c5f16e5` với `npm ci`, `npm run build` và `.\mvnw.cmd clean package`. Maven báo không có unit test Java. Kiểm thử sử dụng API thật và Edge/Playwright qua Vite proxy.
- Đã chạy 13 bộ smoke API/UI của BRS và P0.1–P0.4. Hồi quy kiểm tra căn/hộ/nhân khẩu, biến động, biểu phí, kỳ thu, thông báo, công nợ, quỹ, thanh toán, lịch sử, Dashboard, báo cáo, CSV và phiếu. P0.3 chạy lại ca rollback với quyền tạo trigger fixture trên MySQL kiểm thử riêng. P0.1 dùng script đang theo dõi trong Git. Thay đổi local của script P0.1 vẫn chờ xác minh.
- Flyway chạy V1–V11 trên schema sạch với tài khoản ứng dụng và migration tách riêng. Tài khoản ứng dụng đọc được cả hai view và bị từ chối CREATE TABLE. Flyway cảnh báo MySQL 26.10 mới hơn dải đã kiểm chứng của phiên bản thư viện. Kiểm thử không ghi vào schema cá nhân. Hai script backup/restore đã phục hồi schema P0.4 riêng, đối chiếu số dòng tài khoản, căn, thanh toán, mã giao dịch, audit và lịch sử Flyway.
- Kiểm thử nâng cấp từ V5 đến V11 với fixture giao dịch đảo thành công. Lịch sử giữ giao dịch đảo, số dư 615.000 đồng khớp trên khoản phải thu, hồ sơ hộ, thông báo, chi tiết giao dịch và báo cáo. Bản phục hồi riêng cũng khớp số dòng đối chiếu. Q06 giữ phạm vi giao dịch đảo lịch sử.
- Rà soát worktree cũ cho thấy thu quỹ và thu bắt buộc, công nợ, bảo vệ thao tác đang xử lý, lịch sử, backup/restore và bằng chứng Sprint đã có trong main hoặc có bản triển khai mới hơn. Bản vá bàn giao Sprint 2 và ghi chú trước BRS được lưu cùng snapshot ngoài dự án. Lịch sử năm nhánh cũ đã nằm trong main. Xóa worktree hoặc nhánh cần xác nhận của chủ repository.

## 07/12/2026 · P0.3 an toàn và phục hồi giao dịch

- Baseline `main` tại `aaea95c`. Đối chiếu workbook gốc 16 AC liên quan US15–US20, TS04 và TS05. Áp dụng BRS Q06 cho US18. Giữ MoSCoW và trạng thái duyệt gốc.
- V11, `PaymentOperationService` và các service ghi thu khóa theo UUID rồi theo khoản hoặc quỹ. Khóa ngoại ghép giữ quan hệ mã–chủ mã. Ghi giao dịch và audit trong một transaction. Kiểm tra số tiền VNĐ nguyên dương, giới hạn 18 chữ số và số dư hiệu lực. Thao tác kết thúc mã chờ giữ audit riêng và chặn yêu cầu ghi đến trễ.
- API tra cứu trả kết quả cho thủ quỹ sở hữu mã. Trình duyệt lưu UUID theo ID tài khoản và giữ nội dung form trong bộ nhớ. Qua reload, đổi màn hình hoặc mở lại tab, thủ quỹ có thể tra kết quả từ bảng phục hồi. Sau khi hết phiên, đăng nhập lại chỉ mở bảng phục hồi. Web Locks được dùng để bảo vệ mã chờ khi nhiều tab tranh cùng vùng lưu. Nếu vùng lưu trình duyệt bị xóa, danh sách chờ cục bộ không còn. Khoản đã ghi tiếp tục tra trong lịch sử. Nếu còn UUID thì có thể tra qua API bằng chủ mã.
- Java 17 Maven Wrapper và Vite production build đạt. MySQL 26.10 cô lập cổng 33319 chạy V1–V11 trên schema sạch. Trên bản sao V10 nâng lên V11, 2 giao dịch tổng 250.000 đồng đều có chủ mã đúng. Giao dịch lịch sử đã đảo vẫn tra cứu được và số dư giữ 615.000 đồng. Cảnh báo tương thích phiên bản Flyway được ghi khi khởi động.
- BRS API và Edge, P0.1 API/Edge và P0.2 API/Edge đều đạt. Smoke P0.3 kiểm tra gửi lặp, cùng mã đồng thời, xung đột dữ liệu/tài khoản, hai thủ quỹ tranh số dư, hai mã cùng số tiền, thu hết, đóng mã tranh với ghi thu, bị ép lỗi sau INSERT để kiểm tra rollback và phiếu giữ nguyên sau xóa mềm thủ quỹ. Kiểm tra period/dashboard/báo cáo khớp sau khi thu.
- Edge/Playwright đối soát sau khi cắt phản hồi đã commit, reload, mất mạng, đóng tab, hết phiên giữa giao dịch và 504 sau khi thu góp. Trong test, mỗi thao tác đã commit chỉ có một giao dịch và bản ghi chờ chỉ chứa UUID.
- Nghiệm thu tại http://127.0.0.1:15213 trên `p03_demo`. Dữ liệu tháng 2026-12 có DEMO-1201 chưa thu (dư 600.000 đồng), DEMO-1202 thu một phần (dư 400.000 đồng) và DEMO-1203 đã thu đủ. Đã đăng nhập thử cả ADMIN và CASHIER. Không dùng bluemoon_db.


## 07/12/2026 · P0.2 biểu phí, kỳ thu, thông báo và công nợ

- Baseline `main` tại `578f6a0`. Đối chiếu đề bài gốc, workbook US10/11/13/14/17/20 và kết quả P0.1. Giữ MoSCoW gốc. Phạm vi phát sinh gồm phí AREA và FLAT, gia hạn giá theo tháng và snapshot lịch sử. Bổ sung tìm danh mục theo tên/mã.
- `BillingPeriodService` và V10 lưu lý do bỏ qua, giữ khoản đã lập, chặn phát sinh tháng đã qua, chặn chốt kỳ rỗng và yêu cầu xác nhận cảnh báo theo revision. Hộ ở căn đã thay người không nhận công nợ hộ trước. Xem các chính sách chờ xác nhận tại `DECISIONS.md`.
- `BillingPeriods.jsx` dựa trên API cho danh sách khoản, lý do bỏ qua và thông báo theo hộ. Bản xem trước có đánh dấu. Bản chính thức có thời điểm lập, thông tin hộ/căn, đơn giá/diện tích từng dòng và ba số tổng gốc/đã thanh toán/còn nộp. Hỗ trợ in và CSV. View công nợ V10 được dùng ở khoản, hộ, căn, kỳ, dashboard, báo cáo và đối chiếu giao dịch.
- Maven Wrapper đóng gói Java 17 và Vite production build đạt. Build Vite trong thư mục kiểm thử có dependency riêng. MySQL 26.10 cô lập cổng 33319 chạy V1–V10 từ schema sạch và V9 → V10 trên bản phục hồi `p02_restore_v9`. Bản phục hồi giữ hai giao dịch tổng 250.000 đồng. Giao dịch lịch sử đã đảo vẫn tra cứu được, khoản 615.000 đồng có số đã thu hiệu lực 0 đồng và còn 615.000 đồng. Flyway cảnh báo phiên bản MySQL mới hơn dải đã thử.
- Smoke BRS API căn/tài khoản, biểu phí/kỳ, thanh toán/quỹ gồm T26, giao dịch/báo cáo và Edge đạt. Smoke cư trú P0.1 API và Edge đạt trên schema P0.2 riêng. BRS kiểm tra xác nhận cảnh báo trước khi chốt theo hợp đồng mới. Smoke P0.2 kiểm tra đơn giá sai/trùng, giữ snapshot, phát sinh không trùng, chặn kỳ rỗng/quá khứ, tách hộ cũ/mới, thu một phần/thu đủ và CSV theo hộ. Kiểm thử nâng cấp kiểm tra khoản đã đảo tại các màn hình dùng số dư.
- Smoke Edge P0.2 chạy ở viewport 390 × 844. Đã kiểm tra tìm danh mục, xem phiên bản giá, lý do bỏ qua, bản nháp, tải CSV và thông báo của hộ trả một phần. PDF A4 có một trang, đủ mã căn và ba số tiền, không có nút in trong nội dung xuất.
- Bản nghiệm thu tại http://127.0.0.1:15203 dùng `p02_demo`. Kỳ 2028-02, căn DEMO-1303 có thông báo 840.000 đồng phải thu ban đầu, 50.000 đồng đã thanh toán và 790.000 đồng còn nộp. Kỳ 2028-03 là mẫu xem trước.


## 07/12/2026 · P0.1 căn hộ, hộ gia đình và cư trú

- Baseline `main` tại `83d740f`. Đối chiếu luồng cư trú trước BRS tại `b0351da`. Phạm vi là US05–US09 và tính nhất quán hồ sơ với phí. Thay đổi nằm ở backend `housing`, `SecurityConfig`, các service lập kỳ/khoản phải thu/báo cáo, migration V9 và frontend `Apartments`, `Households`, `Management`, `FinancialSummary`.
- Bổ sung sửa chi tiết nhân khẩu, quản lý hộ và chủ hộ, bốn sự kiện cư trú, ngày hiệu lực, lịch sử/phân trang, CSV giới hạn trường và audit. Tách chuyển đi khỏi xóa mềm. Người cuối rời hộ làm căn chuyển trống. Hộ mới có ID riêng, khoản thu giữ hộ gốc và phiếu đã ghi. Phí mới lưu snapshot tên chủ hộ khi có nguồn.
- Maven Wrapper biên dịch Java 17 và đóng gói thành công. Build Vite thành công từ bản sao source trong workspace với dependency riêng vì `frontend/node_modules` của worktree là junction tới thư mục bên ngoài vùng ghi. `git diff --check` và cú pháp script UI đạt.
- MySQL 26.10 cô lập cổng 33319. Chạy V1–V9 trên schema sạch. Nâng cấp schema V5 có fixture BRS và hai sự kiện cũ lên V9. Kiểm tra trực tiếp giữ nguyên hai khoản thanh toán 250.000 đồng, hai mã phiếu, khoản phí 615.000 đồng còn dư 415.000 đồng và hai bản ghi cư trú. Giá trị cũ TEMP_ABSENCE đã hết hiệu lực trả ARRIVAL qua view. V1–V8 giữ nguyên. Flyway có cảnh báo phiên bản MySQL mới hơn phiên bản đã thử chính thức.
- Smoke API P0.1 kiểm tra được tạo/sửa/xem, lệnh sai quyền, trường thiếu, tìm rỗng, chuyển chủ hộ, biến động và khoảng ngày sai/chồng lấn, đóng hộ khi người cuối rời đi, bỏ căn trống khi phát sinh, đổi hộ mà giữ nợ/phiếu, báo cáo và CSV. Kiểm tra SQL xác nhận audit có người ghi, thao tác và metadata xuất. Smoke BRS căn/tài khoản, biểu phí/kỳ, thanh toán/quỹ (gồm T26) và báo cáo chạy qua Vite proxy. T08 kiểm tra trạng thái VACANT tự đồng bộ sau xóa mềm hồ sơ cuối theo phạm vi P0.1.
- Playwright/Edge qua Vite proxy đạt smoke UI BRS và smoke P0.1 ở viewport 390 × 844, gồm thêm căn, sửa hồ sơ, nhập ngày sai, lưu biến động, chọn chủ hộ, chuyển đi và tải CSV. Bản nghiệm thu tại http://127.0.0.1:15193 dùng schema riêng p01_demo với hồ sơ giả lập. Health trả UP cho API và DB.
- Sao lưu schema nâng cấp bằng script hiện có và khôi phục vào p01_restore. Kiểm tra lại hai giao dịch 250.000 đồng, hai sự kiện và các bảng nguồn của view thuộc đúng schema được khôi phục.
- Đối chiếu AC US05–US09 tại `REQUIREMENTS.md`. Các quy tắc đang chờ nhóm duyệt gồm tạm trú/vắng là trạng thái theo ngày, thứ tự sự kiện, lựa chọn chủ hộ và thời điểm chọn hộ khi phát sinh phí. Xem `DECISIONS.md`.

## 03/12/2026 · Kiểm thử BRS 2.0

- Đã cập nhật ADMIN/CASHIER, căn và nhân khẩu, giá hiệu lực, kỳ thu và công nợ, thu từng khoản, quỹ tự đóng, giao dịch/phiếu, dashboard và báo cáo. Báo cáo và CSV đọc dữ liệu thực từ MySQL.
- Maven Wrapper `clean package` đạt, biên dịch `--release 17` bằng JDK 25 hiện có. Maven không có bộ JUnit. Vite production build, kiểm tra cú pháp script UI và `git diff --check` đạt. Frontend chưa cấu hình lệnh lint.
- Smoke HTTP theo BRS qua Vite proxy gồm housing/accounts, billing, payments/campaigns và history/reporting đạt. Playwright/Edge headless kiểm tra quyền UI, ghi góp, in lại phiếu, reload và các thao tác bị loại. Xem dấu vết T01–T37 trong [đối chiếu BRS](BRS_GAPS.md).
- MySQL 8.4.13 cô lập áp dụng V1–V8 trên schema sạch. Trên schema riêng được tạo từ V5, Flyway áp dụng V6–V8 và giữ hai giao dịch tổng 250.000 đồng, mã và liên kết cũ. Khoản 615.000 đồng vẫn đã thu 200.000 đồng, còn 415.000 đồng. Trường lịch sử chưa biết không được thay bằng dữ liệu giả.
- Chưa nâng cấp schema nhóm sử dụng hoặc kiểm tra máy in vật lý. Các căn cũ chưa rõ trạng thái, biểu phí chưa rõ công thức và quỹ cũ thiếu dữ liệu vẫn cần nhóm rà soát trước triển khai. Giữ nguyên kết quả Sprint dưới đây để truy vết.

## Sprint 2 · Kết quả nghiệm thu bổ sung

| Phạm vi | Kết quả kiểm thử |
| --- | --- |
| US07, US11, US13, US14 | 8/8 AC đạt qua kiểm thử biến động, đơn giá, kỳ nháp/chốt và thông báo. |
| US12 | 2/2 AC đạt. Thủ quỹ ghi đúng hộ/đợt, gửi lặp cùng mã không tạo bản ghi mới, số dư phí bắt buộc giữ nguyên. |
| TS04 | AC01 đạt với nhật ký đơn giá có người thao tác, thời điểm và đối tượng. AC02 đã chặn PATCH/DELETE audit cho cả hai vai trò, nhưng còn thiếu kịch bản trên màn hình báo cáo chưa triển khai. |
| US24 (truy vết từ Sprint 1) | 2/2 AC về quyền cấu hình đơn giá và nhật ký, thống kê riêng. |

Tổng Sprint 2 có 5/5 User Story đạt kiểm thử 10/10 AC chức năng. Tính cả TS04 thì 11/12 AC đã có bằng chứng đầy đủ. Các quy tắc nghiệp vụ tạm và review PR còn chờ nhóm xác nhận.

Build sạch backend và Vite đạt trên bản ghép các thay đổi local của hai worktree. Hồi quy REST Sprint 1 và Sprint 2 qua proxy đều đạt, gồm các ca dữ liệu không hợp lệ và phân quyền. Edge kiểm tra cột số dư kỳ chốt, tra hộ và ghi tiền góp. SQL trên MySQL thử nghiệm 33307 xác nhận V1–V5 thành công, audit của đơn giá và tiền góp tồn tại, không có loại tự nguyện trong charges. Flyway vẫn cảnh báo phiên bản MySQL mới hơn dải đã kiểm chứng của thư viện.

### Sprint 3 còn lại

- US15: Luồng thủ quỹ thu phí bắt buộc từng phần, chặn số tiền sai hoặc vượt dư, kiểm soát hai người thu đồng thời.
- US17: Hoàn thiện số dư theo căn/kỳ sau thu thực tế, xử lý giao dịch hiệu lực nhất quán.
- US19: Hoàn thiện mã thao tác cho luồng thu bắt buộc và kiểm thử gửi đồng thời, khôi phục khi trạng thái phản hồi chưa rõ.
- US20: Tra cứu khoản thu theo căn, kỳ, loại phí và trạng thái, phân quyền theo phạm vi.
- TS03: Lập và kiểm thử backup/restore trên schema riêng, so khớp dữ liệu hữu ích và ghi kết quả.
- Kiểm thử lại US12 với sổ thu đầy đủ khi tích hợp Sprint 3. Nghiệm thu TS04-AC02 trên màn hình báo cáo khi phát triển ở Sprint 4.

Xem [bàn giao hai worktree](SPRINT2_HANDOFF.md). Phần bổ sung chưa commit, chưa push.

## Sprint 2 · Bàn giao theo tác giả thực tế

- Tiếp tục chuẩn bị và kiểm thử theo hai nhánh đã phân công. Phần chưa xác nhận tác giả giữ dạng thay đổi local để bàn giao. Tạm dừng commit dưới danh tính YenNTH-git.
- Các PR đang mở để review. Quy tắc này không thay đổi các commit đã push hoặc các mốc nghiệm thu nghiệp vụ.

- Bàn giao biểu phí cho `ogneyu` ở worktree local `.local/sprint2-billing-handoff`. `BillingPeriods.jsx` khóa đổi kỳ khi yêu cầu chốt, lập lại hoặc đọc thông báo đang chạy để tránh gắn phản hồi với kỳ khác. Build frontend và `git diff --check` đạt.

## Sprint 2 · Đợt góp và biến động cư trú

- Nhánh `sprint2/campaigns` có màn hình và API mở, xem và đóng đợt góp. Quản trị viên chỉ dùng loại tự nguyện đang áp dụng, thủ quỹ đọc danh sách. Đóng lặp giữ nguyên trạng thái và không ghi trùng audit.
- US07 đã kiểm thử ghi lịch sử, trạng thái hiệu lực, hết hạn đợt tạm thời, từ chối ngày đảo ngược hoặc chồng lấn và kiểm soát quyền. Quy tắc tạm là ngày bắt đầu đến hôm nay, ghi theo thứ tự, đợt tạm có ngày kết thúc.
- Build backend/frontend và smoke test trên MySQL 26.10 cô lập cổng 33306 đạt. SQL xác nhận audit, trạng thái cư trú đã lưu và không có phí tự nguyện trong bảng khoản phải thu.
- US12 hiện có thiết lập đợt. Ghi nhận tiền góp và nghiệm thu công nợ đầy đủ cùng sổ thu ở Sprint 3. US20 tiếp tục ở Sprint 3. TS04 có audit biểu phí, kỳ, đợt góp và cư trú, còn hủy giao dịch ở mốc sau.


## Sprint 2 · Kiểm tra tích hợp trước review

- Hai nhánh hợp nhất thử bằng merge tree sạch. Clean package Java và build React của bản tích hợp đạt. Flyway V1–V5 chạy trên schema MySQL thử nghiệm mới tại cổng 33306, các file migration giữ nguyên.
- Qua Vite proxy, cả bộ smoke Sprint 2 và hồi quy bốn module Sprint 1 đều đạt. Edge chạy đăng nhập, mở thông báo kỳ đã chốt, tạo/đóng đợt và xem lịch sử cùng trạng thái cư trú.
- PR #1 và #2 hướng về main, đang ở dạng nháp để nhóm review, xác nhận quy tắc nghiệp vụ và đóng góp thực tế. Main vẫn ở a51028d.

## 01/12/2026 · Sprint 0

| Hạng mục | Trạng thái |
| --- | --- |
| Kiểm kê | Có docs gốc, template, Microsoft và Git chưa có commit. MySQL2610 ở trạng thái Running khi kiểm tra |
| Nguồn | Trích xuất lớp văn bản của 3 PDF (3, 3 và 117 trang) và tất cả ô có dữ liệu của 7 sheet. Các ảnh và hình minh họa nhúng PDF chưa được rà soát đầy đủ |
| Template | Đọc tĩnh cấu trúc, cấu hình phụ thuộc, frontend routes/API và các lớp nghiệp vụ backend liên quan |
| Hồ sơ | 9 file Markdown, thiết kế và kế hoạch chờ nhóm duyệt |
| Sprint 1–4 | Chưa triển khai. Chưa có schema, API hay giao diện chạy được của BlueMoon |
| Runtime | Chưa chạy template hoặc ứng dụng. Chưa xác minh phiên bản MySQL qua SQL |

Theo dõi [yêu cầu](REQUIREMENTS.md), [kiến trúc](ARCHITECTURE.md) và [quyết định](DECISIONS.md). Khi chạy Sprint, ghi ngày, story/AC, trạng thái, bằng chứng test hoặc lý do còn mở.

## 01/12/2026 · Nền tảng Sprint 1

| Hạng mục | Kết quả |
| --- | --- |
| Rà soát hình PDF | Xem trực tiếp trang 42, 44, 46, 50, 57, 63, 74–76 và 98 của Tài liệu bài tập. Dùng bố cục đầu–trái–thân và các luồng tách thu bắt buộc/đóng góp để đối chiếu. Kiểu tiền và bảng hóa đơn mẫu chỉ là tham chiếu, schema theo DATABASE.md |
| Backend | Java 17.0.12, Spring Boot 3.4.3, Maven Wrapper 3.9.9. Clean package thành công sau khi dừng tiến trình cũ đang khóa JAR trên Windows |
| Frontend | Cài được dependency, npm ls hợp lệ, Vite build thành công. Route tổng quan và căn hộ trả trang SPA. Edge headless render giao diện và trạng thái API/MySQL đã kết nối |
| API và phiên | Health 200 trực tiếp và qua proxy. Chưa đăng nhập trả 401 với /me. Ghi thiếu CSRF trả 403, dữ liệu rỗng trả 400, mật khẩu sai trả 401, đăng nhập đúng trả ROLE_ADMIN. Token cũ bị từ chối sau đăng nhập. Đăng xuất trả 204, /me sau đó trả 401 |
| MySQL và Flyway | Instance MySQL 26.10.0 cô lập trên 127.0.0.1:33306. Runtime dùng tài khoản DML, Flyway dùng tài khoản migration riêng. V1–V3 đều thành công, tổng 14 bảng gồm lịch sử Flyway. Khởi động lại xác thực 3 migration và không chạy lại. Mật khẩu quản trị mẫu lưu dạng BCrypt |
| MySQL2610 | Service chạy và lắng nghe TCP 3306. MySQL trả 1045 khi thử tài khoản ứng dụng không có mật khẩu. Chưa cấp quyền hoặc chạy migration trên service này |
| Git | Đã xác minh ignore tài liệu gốc, template, Microsoft, thư mục nội bộ, cache, build và tệp bí mật. |

Đăng nhập và kiểm tra phiên là nền cho US01/TS01. US24 mới có khung quyền kỹ thuật, các quyền nghiệp vụ chưa được nghiệm thu. US02, US03, US05, US06 và US10 vẫn còn trong Sprint 1. Các module thu phí, cư trú, báo cáo và quản trị tài khoản đang ở trạng thái điều hướng. Kiểm thử ở trên là smoke test thực tế, Maven hiện chưa có bộ test tự động.

## 01/12/2026 · Xác nhận môi trường local

- Nhóm xác nhận MySQL2610 cổng `3306`, Flyway và backend cổng `8080` đã khởi động thành công. Kiểm tra trực tiếp service MySQL2610 đang chạy và tiến trình nghe cổng 8080 có kết nối TCP tới MySQL cổng 3306. Health API trả HTTP 200 với `{"status":"UP","database":"UP"}`.
- Việc chạy Flyway trên cổng `3306` được ghi theo xác nhận của nhóm. Bằng chứng kiểm thử trước đó về từng migration V1–V3 vẫn thuộc instance kiểm thử cổng `33306`. Backend hiện tại được giữ chạy trong suốt lượt kiểm tra.

## 01/12/2026 · Sprint 1, tài khoản

- US02-AC01/02 và US03-AC01/02 đã qua smoke test REST với MySQL 26.10 trên cổng 33306. V4 thêm auth_revision để hủy phiên khi đổi mật khẩu, vai trò hoặc trạng thái. SQL xác nhận tài khoản có người cấp, mật khẩu BCrypt và migration thành công.
- API kiểm tra dữ liệu, chặn trùng, từ chối thủ quỹ truy cập quản trị, chặn thay đổi quyền của chính mình và vô hiệu phiên cũ. Edge headless đã thử chuyển hướng, đăng nhập và tạo tài khoản qua giao diện.
- Tạm dùng chính sách mật khẩu như lúc khởi tạo quản trị và trạng thái ACTIVE khi cấp tài khoản. Giữ nguyên trạng thái duyệt nghiệp vụ trong Backlog. US24 chưa nghiệm thu AC cấu hình đơn giá (Sprint 2).

## Sprint 1 · Căn hộ

- US05-AC01/02 đã qua smoke test REST với MySQL 33306. Kiểm tra tạo căn và hộ trong cùng giao dịch, trùng mã, diện tích không hợp lệ, bộ lọc, chi tiết, cập nhật trạng thái và lưu dữ liệu qua truy vấn SQL.
- Edge đã thử tạo căn kèm hộ, lọc, xem chi tiết và cập nhật. Thủ quỹ chỉ nhận mã và ID căn. Bộ lọc phục vụ danh sách Sprint 1, chưa nghiệm thu tìm kiếm mở rộng US09.

## Sprint 1 · Hộ gia đình và nhân khẩu

- US06 đã qua kiểm thử API cho trường tối thiểu fullName, liên kết đúng hộ/căn, trả lỗi theo trường thiếu và chặn truy cập thủ quỹ. Việc chốt bộ trường chính thức vẫn chờ nhóm duyệt.
- V5 bảo đảm ở MySQL rằng chủ hộ thuộc đúng hộ. Smoke test kiểm tra tạo hộ, hộ trùng, sửa tên, lọc, chặn truy cập chéo, chỉ định chủ hộ. Edge đã thực hiện chọn hộ, thêm, chỉ định chủ hộ và sửa nhân khẩu. SQL xác nhận liên kết đã lưu.
- Chưa triển khai biến động cư trú, lịch sử chuyển hộ, xuất hồ sơ hoặc tra cứu mở rộng ngoài các bộ lọc phục vụ màn hình Sprint 1.

## Sprint 1 · Danh mục phí

- US10-AC01 đã qua kiểm thử tạo và phân loại khoản phí. Đã kiểm tra mã trùng, dữ liệu không hợp lệ, lọc, sửa tên, ngừng áp dụng và từ chối thao tác của thủ quỹ.
- US10-AC02: trên MySQL cô lập đã kiểm thử loại phí có khoản thu thuộc kỳ FINALIZED. API từ chối xóa và đổi tính chất, cho ngừng áp dụng, SQL xác nhận kỳ và số tiền 55.000 VNĐ giữ nguyên. Quy tắc dùng trạng thái khi sinh kỳ mới còn chờ Sprint 2 và nhóm duyệt.
- Clean package backend, build frontend, smoke test HTTP cả bốn module và thao tác Edge đều đạt. Flyway V1–V5 thành công trên MySQL 33306. Backend hiện có cổng 8080 và MySQL cổng 3306 chỉ kiểm tra đọc.

## Sprint 3 · Ghi thu bắt buộc và sao lưu thử nghiệm

- Nhánh local `sprint3/mandatory-collections` ở worktree `.local/sprint3-collections` xây từ nhánh biểu phí Sprint 2. Các thay đổi bàn giao Sprint 2 ở hai worktree cũ được giữ nguyên.
- Đã build Java và React. MySQL thử nghiệm cổng 33308 kiểm tra lọc căn/tháng/trạng thái, quyền, thu từng phần, số không hợp lệ và vượt dư, gửi lại cùng mã, hai giao dịch cùng số tiền và hai thủ quỹ thu đồng thời. Chỉ một giao dịch được duyệt khi tổng hai lần thu vượt dư. Kiểm thử lại luồng biểu phí Sprint 2 đạt.
- Thủ quỹ ghi thu bắt buộc bằng `POST /api/v1/charges/{id}/payments` với `Idempotency-Key`. Đường dẫn này cho phép tích hợp cạnh API thu tự nguyện Sprint 2. Quyết định thống nhất hợp đồng `POST /payments` ở bước tích hợp hai nhánh chưa xuất bản. GET /api/v1/charges tra các khoản bắt buộc thuộc kỳ chốt.
- `scripts/Backup-BlueMoon.ps1` đã ghi SUCCESS và FAILED trong ca thử. Khôi phục trên schema mới khớp 2 căn, 4 tài khoản, 2 khoản thu, 4 giao dịch và tổng 55.501 đồng. Chưa đặt lịch chạy trên môi trường nhóm.
- Chưa commit hoặc push. Cần đối chiếu phần đóng góp thật và author name/email được phép sử dụng. Mốc tích hợp và hồi quy thu góp trên nhánh Sprint 2 còn mở.

## 02/12/2026 · Kiểm thử tích hợp Sprint 3 sau khi tiếp tục

- Tìm thấy mã đã triển khai, JAR, frontend build và log sao lưu từ lượt trước. MySQL2610 đang chạy trên 3306, backend 8080 và các dịch vụ kiểm thử khi bắt đầu lượt đã dừng. Dùng lại bản tích hợp và khởi động kiểm thử ở 33309/18087/15187 với schema mới, giữ nguyên dữ liệu cũ và mọi worktree.
- Build Java 17 bằng Maven Wrapper và build React đạt. Bộ smoke REST Sprint 1, Sprint 2 (kỳ thu, cư trú, đợt góp và US12) và Sprint 3 đều đạt trên schema sạch. Edge chạy chuyển hướng đăng nhập, lọc, tổng theo bộ lọc, thu từng phần và tải lịch sử thật. V1–V5 vẫn giữ nguyên.
- US15, US17, US19, US20 đạt 8/8 AC chức năng. TS03 đạt 2/2 AC trong môi trường kiểm thử: job hẹn giờ thử ghi SUCCESS và lỗi có log FAILED. Restore trên schema rỗng khớp 7 căn, 13 tài khoản, 2 nhân khẩu, 2 khoản thu, 7 thanh toán và 190.501 đồng. Restore lặp vào schema đã có bảng bị chặn. Lịch sao lưu chính thức còn chờ nhóm xác định.
- `ogneyu` tiếp nhận nhóm backend/smoke ở `sprint3/mandatory-collections`. `mintruccute` tiếp nhận frontend và backup/restore ở `sprint3/collections-ops`. Hai bản vá trong `.local/sprint3-handoff-patches` đều qua `git apply --check` trên bản sạch ở 4ff3364. Hướng dẫn, API, DATABASE và TEAM_ASSIGNMENT nằm trong worktree operations.
- Kết quả trên là kiểm thử kỹ thuật, chờ review và tích hợp. GitHub vẫn có 13 commit trên main của YenNTH-git và hai PR nháp Sprint 2. Chưa có commit/push Sprint 3 vì chưa đối chiếu được phần đóng góp thực tế với tác giả. Các commit, bản vá Sprint 2 và worktree nguồn được giữ nguyên.

## Sprint 2 · Biểu phí và kỳ thu

- Đã triển khai US11, US13 và thông báo xem/in của US14 trên nhánh `sprint2/billing-periods`. Kiểm thử REST và MySQL 26.10 cô lập cổng 33306 xác nhận quyền, trùng đơn giá/tháng, rollback khi thiếu giá, làm tròn, revision cũ, giữ nguyên số tiền kỳ chốt và chặn thông báo khi kỳ còn nháp. Build backend và frontend đạt.
- US24 đã kiểm tra thủ quỹ bị từ chối cấu hình và quản trị viên thêm đơn giá có audit. TS04 có nhật ký biểu phí và kỳ thu. Kiểm tra nhật ký khi đảo giao dịch thuộc mốc sau.
- Chính sách thử nghiệm chờ nhóm duyệt: lấy căn đang hoạt động có hộ hiệu lực ngày đầu tháng, bỏ qua căn trống, làm tròn HALF_UP đến đồng, hạn nộp từ đầu kỳ. Đơn giá do quản trị nhập. Thông báo chỉ xem và in.

## 03/12/2026 · Bản phát hành tích hợp Sprint 1–3

- Quyết định Git mới cho phép commit/push bằng danh tính đã xác minh của YenNTH-git. Giữ nguyên tác giả của lịch sử và chỉ ghi nhận thành viên khác khi có đóng góp thực tế được xác nhận.
- Nhánh phát hành giữ nguyên lịch sử của PR #1 và #2. Đã đối chiếu 4 worktree, xác thực cả 6 bản vá và ghép 20 file mã nguồn/kiểm thử từ các worktree. Mã nguồn và bản vá đang bàn giao vẫn được giữ tại máy.
- Build sạch bằng Maven Wrapper và build Vite đạt. REST Sprint 1–3, hồi quy US12, thu từng phần, thanh toán vượt dư, gửi trùng, đồng thời, lọc và quyền đều qua. Edge đã thử lọc, xem tổng, ghi thu, xem lịch sử và ghi tiền góp.
- MySQL 26.10 cổng 33309 thử với schema mới, Flyway V1–V5 thành công. Job backup ghi SUCCESS và ca lỗi ghi FAILED. Phục hồi sang schema rỗng khớp 8 căn, 14 tài khoản, 2 nhân khẩu, 2 khoản phải thu, 8 thanh toán và 275.601 đồng. Chặn phục hồi lặp. Môi trường MySQL 3306 chưa được triển khai bản phát hành trong lượt này.
- Sprint 4 chưa triển khai. TS04-AC02 còn chờ nghiệm thu trên màn hình báo cáo. Lịch sao lưu chính thức, RPO/RTO và các quy tắc nghiệp vụ đang dùng tạm vẫn chờ nhóm chốt.
