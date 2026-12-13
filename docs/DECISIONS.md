# Quyết định và câu hỏi mở

## Tòa A, 30 tầng

- Theo đề, chung cư BlueMoon ở ngã tư Văn Phú, khởi công năm 2021, hoàn thành năm 2023, xây trên khu đất 450 m² và có 30 tầng. Tầng 1 là kiot, tầng 2–5 là 4 tầng đế, tầng 6–29 là 24 tầng nhà ở và tầng 30 là penthouse. V23 lưu các số liệu này trong `buildings` và suy ra `apartments.floor_zone` từ tầng.
- Tổng diện tích các căn trên một tầng không vượt 450 m², nên một căn cũng không vượt 450 m². Trigger V23 chặn khi thêm hoặc sửa diện tích căn. Dữ liệu ghi trước V23 không bị chặn hồi tố, và view `building_floor_usage` cho thấy tầng vượt mức nếu có. Hệ thống vẫn cho tạo căn ở tầng kiot và khối đế. Seed demo chỉ đặt hộ cư trú ở tầng nhà ở và penthouse.
- Tòa A là tòa hoạt động duy nhất, tầng từ 1 đến 30. Hai chữ số cuối của mã căn là số căn từ 01 đến 99. Đăng ký thủ quỹ mặc định Tòa A với mọi thông tin liên hệ, kể cả khi chỉ nhập email.
- V22 giữ ID căn, các hộ và khoản thu. Mã cần đổi lấy số còn trống trên cùng tầng và lưu đối chiếu trong `apartment_code_history`. Tra cứu lịch sử dùng được cả mã căn hiện hành và mã ghi trên phiếu cũ. Phiếu cũ giữ nguyên nội dung đã ghi nhận.
- Yêu cầu đang chờ chuyển về tòa A. Dữ liệu tòa và quyết định cũ lưu lịch sử. Schema có căn ngoài tầng 1–30 hoặc hơn 99 căn một tầng cần rà soát trước khi chạy V22.

## Đăng ký thủ quỹ

- Người đăng ký nhập họ tên, tên đăng nhập, ít nhất một cách liên hệ, tòa mong muốn và mật khẩu do mình chọn. Cấp CASHIER sau khi ADMIN duyệt. ADMIN vẫn có luồng cấp thủ quỹ trực tiếp theo P0.4.
- V21 lưu hash mật khẩu trong yêu cầu chờ duyệt. Khi chấp thuận, trigger V13 tạo tài khoản và phân công tòa từ yêu cầu. Hash được dọn khỏi yêu cầu sau khi duyệt hoặc từ chối. Yêu cầu cũ thiếu mật khẩu cần từ chối để người đăng ký gửi lại.
- Danh sách yêu cầu và nội dung liên hệ dành cho ADMIN. Từ chối bắt buộc có lý do. Tài khoản USER vẫn do ADMIN cấp theo căn hiện hành.

## Cổng chủ hộ US27

- ADMIN cấp một tài khoản USER cho mỗi căn đang có chủ hộ và có thể khóa hoặc mở khóa. Máy chủ lấy phạm vi từ liên kết tài khoản, căn, hộ và chủ hộ. Liên kết chỉ có hiệu lực khi hồ sơ vẫn là chủ hộ hiện hành của căn.
- Hộ gia đình gửi yêu cầu thêm Thành viên hoặc Người thuê. Yêu cầu lưu riêng ở trạng thái Chờ xác minh, hiển thị ở tab cùng tên của ADMIN. Khi duyệt, hệ thống thêm và xác minh nhân khẩu trong cùng giao dịch. Yêu cầu bị từ chối chỉ giữ trong lịch sử.
- Phản ánh bắt đầu ở Đang xử lý. ADMIN duyệt hoặc từ chối trong mục Phản ánh. Chủ hộ xem kết quả với tài khoản đã gửi.
- Khoản phải đóng và giao dịch dùng dữ liệu hiện có của đúng hộ. Đóng góp hiển thị quỹ đang mở và tiến độ tổng. Tài khoản cá nhân cho chủ hộ xem thông tin và đổi mật khẩu.

## Thu hộ tiện ích US26

- CASHIER nhập từng khoản điện, nước hoặc internet theo số tiền trên thông báo của nhà cung cấp. **Thêm khoản thu hộ** nằm trong **Khoản phải thu**. ADMIN lập và chốt kỳ, xem công nợ ở chế độ chỉ đọc.
- Chỉ lập cho căn đang có hộ trong kỳ chưa chốt. Mỗi bộ căn, kỳ và loại dịch vụ có một khoản. Khoản gắn với hộ hiện hành, kỳ giữ nguyên hộ chịu phí nếu căn đã có khoản của hộ khác. Lập lại kỳ giữ các khoản đã nhập. Chốt kỳ khóa việc thêm khoản, phần nợ vẫn thu theo luồng chung.
- V19 tạo ba loại phí thu hộ để phân loại khoản phải thu. Số tiền nhập tay được lưu cùng thông tin căn và hộ tại lúc lập. Thu tiền và in phiếu dùng giao dịch hiện có.

## Đăng ký xe theo yêu cầu mở rộng US25

- ADMIN đăng ký ô tô và xe máy theo chủ hộ hiệu lực của căn. Hộ giữ xe khi thay chủ hộ trong cùng hộ. Xe của hộ cũ không chuyển sang hộ mới. Biển số chuẩn hóa thành chữ hoa và bỏ dấu cách, chấm, gạch ngang trước khi kiểm tra trùng trên toàn hệ thống.
- V18 thêm hai biểu phí bắt buộc từ tháng áp dụng migration theo giờ Việt Nam. Ô tô 1.200.000 đồng/xe/tháng, xe máy 70.000 đồng/xe/tháng. Mỗi loại lấy số xe của hộ lúc phát sinh khoản. Kỳ đã có khoản giữ số lượng và giá đã lưu. Hộ không có xe ở loại nào thì không sinh khoản loại đó.
- Backlog gốc vẫn giữ ưu tiên của US25 sau v1. Đợt này bổ sung đăng ký và tính phí xe theo yêu cầu ngày 13/12/2026. Quy trình ngừng đăng ký, chuyển xe giữa các hộ và tính theo số ngày chưa thuộc đợt này.

## Smart UI · Câu hỏi mở để chốt hợp đồng

- Luồng tự gửi của CASHIER đã chốt ở [Đăng ký thủ quỹ](#đăng-ký-thủ-quỹ). Màn công khai đọc danh mục tòa đang hoạt động và nhận yêu cầu mới. Tra cứu kết quả từ bên ngoài vẫn là câu hỏi mở cho Smart UI.
- Cần chốt định danh tòa, danh mục tòa công khai tối thiểu, hiệu lực phân công, chính sách khi phiên đổi quyền và quyền truy xuất phiếu hoặc phục hồi thao tác trước đây sau thu hồi phân công.
- Cần chốt tập trường CASHIER đọc được trong hồ sơ căn, từ điển quan hệ với chủ hộ, dữ liệu được phép tìm theo họ tên và cách xử lý quan hệ khi chủ hộ đổi.
- Cần chốt nguồn số tổng theo tòa, quy tắc chọn kỳ/giờ Việt Nam, phạm vi số liệu cá nhân và cách hiển thị giao dịch không gắn tòa. Cần thống nhất mã phiếu ngắn, tính duy nhất và tương thích mã lịch sử.
- UI-S1 giữ biến động trong ngữ cảnh từng nhân khẩu. Việc thêm một lối vào biến động ở cấp căn hoặc một mục riêng trên sidebar sẽ được rà cùng hồ sơ tổng hợp UI-S4.

[Đề xuất hợp đồng Smart UI](SMART_UI_API_REQUIREMENTS.md)

## UI.1–UI.8 · Quyết định về giao diện

- Chủ dự án duyệt Enterprise Management làm cấu trúc, bề mặt gọn theo Minimal SaaS và trình bày số theo Fintech. Triển khai với React/Vite/JSX/CSS và Lucide hiện có. [Design System](DESIGN_SYSTEM.md) · [Audit](UI_UX_AUDIT.md)
- Trên Khoản phải thu, hiển thị căn, dư nợ và thao tác ở đầu bảng. Giữ các cột đầy đủ trong vùng cuộn ngang có tên và nhận focus. Đặt form thu trước danh sách sau khi chọn và chuyển focus đến bước xem lại. Chủ dự án sẽ nghiệm thu cách thao tác trên thiết bị thực. [Tiêu chí UI](UI_ACCEPTANCE_CRITERIA.md)
## Smart Database V12–V17 (đề xuất 08/12/2026, chờ nhóm duyệt)

- Phạm vi Smart Database ban đầu dùng ADMIN và CASHIER. V20 bổ sung USER cho cổng chủ hộ. Với đăng ký thủ quỹ, tài khoản được tạo qua trigger V13 khi ADMIN duyệt. V21 giữ cả đăng ký qua duyệt và cấp CASHIER trực tiếp theo P0.4.
- Trigger chịu trách nhiệm toàn vẹn và tính nguyên tử khi duyệt. Backend chịu trách nhiệm phân quyền, CSRF, sinh hash bằng `PasswordEncoder` và ánh xạ lỗi. Backend không ghi audit `CREATE_CASHIER` lần hai cho luồng duyệt.
- Phạm vi thủ quỹ theo tòa lấy từ `cashier_active_buildings`. Backend phải kiểm tra trên từng API (chưa triển khai). Thủ quỹ không có phân công thì không có phạm vi (deny by default). Đối tượng ngoài phạm vi trả 404.
- `apartments.building_id` là nguồn chuẩn; `tower` chỉ để hiển thị. Trigger tạm tự tạo tòa khi gặp mã tòa mới để không đổi luồng thêm căn hiện tại. **Câu hỏi mở:** có bỏ hành vi này khi có API quản lý tòa không?
- Quan hệ nhân khẩu không suy từ họ tên. Dữ liệu cũ là `UNKNOWN`. Đổi chủ hộ không ghi đè quan hệ mà sinh `NEEDS_REVIEW` để ADMIN rà soát.
- Mã phiếu ngắn PT/DG đánh số theo tháng Việt Nam của thời điểm nhận tiền, phần số mở rộng sau 9999 và không quay vòng. Mã ngắn chỉ để hiển thị và tra cứu. UUID và `receipt_code` vẫn là khóa phục hồi.
- Giao dịch, bút toán đảo, phân công và yêu cầu đã duyệt không bị xóa. Kỳ đã chốt, đơn giá đã dùng và khoản phải thu của kỳ đã chốt là bất biến ở mức database.
- Biểu phí demo theo đề. DV tính theo diện tích, 4.500 rồi 5.000 đ/m²/tháng, nằm trong khung 2.500–16.500 đ/m²/tháng. QL tính theo diện tích, 7.000 đ/m²/tháng, là mức thấp nhất đề nêu. Đơn giá vẫn do ADMIN nhập theo kỳ. Phí xe máy 70.000 đ/xe/tháng, phí ô tô 1.200.000 đ/xe/tháng (V18) và thu hộ điện, nước, internet (V19) thuộc v2.0.
- Mật khẩu demo dùng chung chỉ dành cho môi trường demo local. Mật khẩu được nhập qua biến môi trường hoặc dấu nhắc ẩn, không có trong Git, migration hay seed. **Câu hỏi mở:** chính sách mật khẩu ban đầu cho tài khoản được duyệt ở môi trường không phải demo.

## Hồ sơ và vòng đời tài khoản P0.4

- Giữ quyết định D03 và ma trận BRS. Luồng đăng ký/cấp tài khoản trong demo là ADMIN mở **Tài khoản thủ quỹ**, cấp tài khoản CASHIER và chuyển thông tin đăng nhập ban đầu qua kênh nội bộ được nhóm chọn. Thủ quỹ đăng nhập và đổi mật khẩu. Nhóm cần xác nhận cách diễn giải luồng đăng ký với giảng viên. P0.4 chưa triển khai tự đăng ký hoặc xác thực email.
- Mỗi người sửa họ tên hiển thị và một trường liên hệ tùy chọn dùng email hoặc số điện thoại. ADMIN quản lý tên hiển thị và vòng đời tài khoản CASHIER. Chỉ chủ tài khoản sửa liên hệ. Tên đăng nhập, vai trò và ID tiếp tục là định danh ổn định.
- Cập nhật hồ sơ giữ các phiên hiện hành. Đổi/reset mật khẩu, khóa và xóa mềm làm phiên cũ mất hiệu lực. Giữ ID tài khoản và mã thao tác giao dịch để chính thủ quỹ còn hoạt động tiếp tục đối soát sau khi đăng nhập lại.

## Vận hành MySQL khi bàn giao

- Dùng tài khoản ứng dụng và Flyway riêng trên từng schema local hoặc kiểm thử. Dùng `scripts/Setup-BlueMoonMySql.ps1` để sinh SQL thiết lập và cấp quyền, gồm quyền view cho V9–V10. Quy trình xử lý migration lỗi bắt đầu bằng backup và phục hồi thử.
- Nhóm cần duyệt lịch backup, vị trí lưu và mục tiêu khôi phục trước khi lên lịch vận hành. Giữ quyết định Q06 cho giao dịch đảo lịch sử và tiếp tục đối soát số dư theo P0.3.

## Quy tắc phục hồi P0.3

- Thao tác chưa xác định kết quả phải được đối soát theo đúng mã và tài khoản đã gửi. Kết quả không tìm thấy chưa chứng minh đã thất bại vì yêu cầu gửi trước có thể vẫn đang chạy.
- Trình duyệt chỉ giữ UUID theo ID tài khoản. Nội dung xác nhận chỉ tồn tại trong bộ nhớ của form. Sau reload, thay tài khoản hoặc đóng tab, tra lại mã. Nếu chưa có giao dịch, thủ quỹ có thể xác nhận kết thúc mã chờ trên máy chủ rồi nhập lại. Máy chủ tuần tự hóa thao tác này với ghi thu để không có yêu cầu đến trễ ghi thêm sau khi mã đã kết thúc.
- Kết thúc mã chờ chỉ áp dụng khi chưa ghi tiền. Giao dịch đã ghi và phiếu gốc tiếp tục đọc được theo quyền hiện hành. Giữ quyết định Q06, chưa mở quy trình đảo hoặc hoàn tiền mới.
- Nếu dữ liệu trình duyệt bị xóa, giao diện mất danh sách UUID đang chờ trên trình duyệt đó. Người giữ UUID có thể dùng chính tài khoản sở hữu để tra qua API. Nếu mất cả UUID, đối chiếu lịch sử giao dịch và công nợ trước khi ghi lại. Danh sách chờ rỗng không chứng minh rằng máy chủ chưa ghi tiền.

## Quy tắc P0.2 chờ nhóm xác nhận

- Giữ cách chọn hộ BRS tại ngày phát sinh theo giờ Việt Nam cho tháng hiện tại và tương lai. Tạm trú/vắng không đổi hộ chịu phí. Bỏ căn trống, căn cần rà soát và hộ chưa bắt đầu hoặc đã kết thúc. Khi căn đã được lập khoản cho hộ khác trong cùng kỳ, giữ các khoản cũ và bỏ phần phát sinh mới của căn đó để tránh giao nợ lẫn hộ.
- Chặn tạo hoặc phát sinh bổ sung cho tháng đã qua. Các khoản lịch sử vẫn đọc, chốt nếu kỳ có khoản và tiếp tục thu. Nhóm cần xác nhận thời điểm xác định hộ khi lập hồi tố, xử lý chuyển hộ trong tháng và cách tính chia theo ngày trước khi mở tính năng đó.
- Kỳ rỗng không được chốt. Cảnh báo cần xử lý phải được ADMIN xác nhận theo đúng revision trước khi chốt. Căn trống là lý do bỏ qua thông thường. Thông báo nháp chỉ xem trước, kỳ chốt được in và xuất CSV. Số còn nộp tính từ giao dịch hiệu lực tại lần lập bản xem/in/xuất. Chưa có kênh gửi tự động.

## Quy tắc P0.1 chờ nhóm duyệt khi nghiệm thu

- Giữ cách lập phí BRS theo hộ hiện hành tại thời điểm phát sinh và giá theo tháng kỳ. Tạm trú/tạm vắng thay đổi trạng thái theo ngày, còn trách nhiệm phí và liên kết hộ chỉ đổi khi ghi biến động chuyển đi. Khoản đã phát sinh giữ nguyên hộ, kể cả khi căn có hộ mới.
- Ghi sự kiện tuần tự, từ ngày hộ bắt đầu đến hôm nay theo giờ Việt Nam. Khoảng tạm tính cả hai đầu. Không lập lịch trước hoặc sửa hồi tố sự kiện đã ghi. Hồ sơ mới chưa có sự kiện hiển thị Đã lập hồ sơ.
- Khi người cuối rời đi hoặc hồ sơ cuối bị xóa mềm, kết thúc hộ và chuyển căn sang trống. Hộ đã kết thúc chỉ đọc. Nếu người cũ quay lại sau khi kết thúc hộ, tạo hồ sơ thuộc hộ mới. Khi chủ hộ rời đi trước các thành viên khác, quản trị chọn người thay thế. Người được thay vị trí chủ hộ chuyển về vai trò thành viên.
- Xóa mềm dành cho hồ sơ sai và có audit riêng. Dữ liệu cũ mâu thuẫn được giữ để rà soát. ADMIN xuất danh sách cư trú với ít nhất một bộ lọc, tập trường giới hạn và nhật ký xuất.

## Quyết định áp dụng cho BRS 2.0

- Áp dụng Q01–Q12. Kỳ chốt vẫn thu nợ, bỏ hạn nộp, giao dịch mới chỉ ghi thêm. Lịch sử đảo đã có được giữ.
- Giá mới là VNĐ nguyên không âm; AREA theo diện tích, FLAT tính một đơn vị/căn; làm tròn HALF_UP đến đồng. Giữ loại phí cũ chưa rõ công thức ở trạng thái cần cấu hình và báo bỏ qua, kể cả phí xe, nước hoặc bảo trì.
- Quỹ tự đóng sau hết ngày kết thúc theo giờ Việt Nam khi đọc hoặc trước khi ghi nhận. Các trường lịch sử thiếu nguồn giữ trống.
- Nhóm cần rà lại căn cũ mâu thuẫn, xác nhận công thức phí cũ và quyết định cách xử lý quỹ cũ thiếu mục tiêu hoặc thời hạn. Lịch sao lưu, RPO và RTO vẫn chờ nhóm chốt.

Các mục dưới đây ghi lại quyết định và câu hỏi của bản trước BRS để truy vết.

Đề xuất ngày 01/12/2026, chờ nhóm duyệt.

| ID | Lựa chọn | Lý do |
| --- | --- | --- |
| D01 | Modular monolith, SPA cùng origin, Spring Security session và CSRF | Phù hợp MySQL local và kiểm soát quyền tập trung |
| D02 | Dùng Vite, Flyway và cấu hình qua biến môi trường | Scaffold và schema có thể tái lập. Chốt phiên bản ở Sprint 1 |
| D03 | Quản trị viên cấp tài khoản | Cách hiểu tạm của luồng đăng ký theo US02 |
| D04 | Nháp/chốt, snapshot và sổ từng phần | Giữ giá lịch sử và số dư nhất quán |
| D05 | Thông báo xem/in kỳ chốt. Mỗi lần thu một khoản hoặc một đợt/hộ | Phù hợp cách hiểu tạm của Raw Log |
| D06 | US25–27 sau v1 | Giữ MoSCoW gốc. Không tính xe, tiện ích vào nợ v1 |
| D07 | Mã thao tác và bút toán đảo | Hỗ trợ US19, TS05, US18 và US21 |

| Mốc | Câu hỏi cần xác nhận | Nguồn |
| --- | --- | --- |
| Sprint 1 | Cấp tài khoản hay tự đăng ký, trạng thái ban đầu, quyền BQT/thủ quỹ, mật khẩu và thời hạn phiên | RAW-019, 021, 022, 029, 036–037 |
| Sprint 1 | Trường hộ/cư dân tối thiểu, chủ sở hữu nhiều căn, liên kết hộ và giới hạn dữ liệu | RAW-001–003, 043 |
| Sprint 2 | Đơn giá thực tế, làm tròn, ngày hiệu lực/đến hạn và căn trống. Dải 2.500–16.500 và “từ 7.000” là tham chiếu | RAW-008–009, 011, 028 |
| Sprint 2 | Biến động hồi tố, ngày tương lai, đợt tạm trú/vắng chồng lấn, kênh thông báo và quy tắc đợt góp | RAW-004–005, 010, 012 |
| Sprint 3 | Phương thức thu, vượt dư, tiêu chí trùng, thu nhiều kỳ và sửa sai. Đề xuất từ chối vượt dư | RAW-013, 026–027, 030 |
| Sprint 3–4 | Lịch backup và RPO/RTO, SLA, phạm vi xuất/lưu giữ, mẫu biên nhận và chỉ tiêu báo cáo | RAW-006, 014, 018, 025, 031, 039–043 |
| Sprint 4 | Hạ tầng đo p95, trình duyệt và kích thước hỗ trợ | TS02, TS06 |
| Sau v1 | Xác minh “1.200.000 nghìn đồng” cho ô tô và nguồn dữ liệu thu hộ | RAW-023–024 |

US12 được giữ ở Sprint 2 theo Backlog, với ghi thu thật trong Sprint 3. Xếp US18 trong Sprint 4 để có bằng chứng US21-AC02. Mẫu đăng ký công khai, ERD mở rộng và ca kiểm thử trong tài liệu môn học là ví dụ tham khảo.

## Triển khai nền tảng

- Dùng schema `bluemoon_db` theo yêu cầu triển khai. Tách tài khoản runtime và Flyway để giới hạn quyền. Cổng mặc định 3306. Instance 33306 chỉ phục vụ kiểm thử cô lập.
- Phiên timeout 30 phút và vai trò kỹ thuật `ADMIN`, `CASHIER` là mặc định triển khai. Quy trình cấp tài khoản, giới hạn thử đăng nhập, chính sách mật khẩu và ma trận quyền chi tiết vẫn cần duyệt. Tạo tài khoản đầu tiên là thao tác khởi tạo local có bật cờ rõ ràng.
- V1–V3 trong Flyway là schema nền theo thiết kế, chưa mở API nghiệp vụ tương ứng. Nếu các giả định thay đổi sau review, thêm migration mới để bảo toàn lịch sử.
- Chọn Spring Boot 3.4.3 theo nền template và Vite cho frontend. Flyway đi kèm Spring Boot cảnh báo phiên bản MySQL 26.10 mới hơn dải hỗ trợ chính thức của bản Flyway này. Kết quả thử thành công trên instance cục bộ được ghi ở PROGRESS.

## Giả định Sprint 2 chờ duyệt

- Kỳ phí dùng căn hoạt động có hộ hiệu lực vào ngày đầu của tháng, bỏ qua căn trống. Dùng diện tích và đơn giá hiệu lực để tính tiền, làm tròn HALF_UP đến đồng. Tái lập nháp cần revision khớp và không tác động kỳ đã chốt.
- Thông báo v1 xem/in từ dữ liệu chốt. Kênh gửi vẫn chờ duyệt. Đợt góp mở/đóng thủ công, ngày kết thúc là dự kiến.
- Biến động cư trú ghi tuần tự, không chồng lấn và chỉ nhận ngày bắt đầu đến hôm nay. Đợt tạm cần ngày kết thúc. API tính lại trạng thái hiệu lực khi đọc để tránh hiển thị nhầm đợt đã hết hạn.
