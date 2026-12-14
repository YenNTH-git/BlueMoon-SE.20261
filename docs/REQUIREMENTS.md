# Yêu cầu BlueMoon v1

BlueMoon quản lý một tòa A gồm 30 tầng. Mã căn có dạng `A-<tầng><số căn hai chữ số>`, ví dụ `A-1203` cho căn 03 tầng 12. Giao diện tiếp tục hiển thị Tòa A. Đăng ký thủ quỹ tự mặc định về tòa A.

US25 có phần mở rộng theo yêu cầu ngày 13/12/2026. ADMIN đăng ký xe cho chủ hộ hiện hành, biển số duy nhất, phí mỗi tháng bằng số xe mỗi loại nhân đơn giá hiệu lực. Đơn giá ban đầu là 1.200.000 đồng/ô tô và 70.000 đồng/xe máy. Bảng backlog bên dưới giữ ưu tiên gốc. Xem [quy tắc đăng ký xe](DECISIONS.md#đăng-ký-xe-theo-yêu-cầu-mở-rộng-us25).

Phần mở rộng US26 giao thao tác nhập thông báo điện, nước, internet cho CASHIER tại **Khoản phải thu**. ADMIN tiếp tục quản lý kỳ và xem công nợ. Áp dụng US26-AC01 và US26-AC02 với vai trò nhập đã thống nhất, giữ ưu tiên gốc của backlog. Xem [quy tắc thu hộ](DECISIONS.md#thu-hộ-tiện-ích-us26).

Phần mở rộng US27 cấp role USER cho chủ hộ. Hồ sơ căn, công nợ, giao dịch và yêu cầu được giới hạn theo hộ. Chủ hộ gửi yêu cầu thêm nhân khẩu và phản ánh để ADMIN xử lý, xem quỹ đang mở và đổi mật khẩu. Giữ ưu tiên gốc của US27. Xem [quy tắc cổng chủ hộ](DECISIONS.md#cổng-chủ-hộ-us27).

Luồng bổ sung của US01 cho phép người xin làm thủ quỹ gửi yêu cầu và đặt trước mật khẩu. ADMIN duyệt yêu cầu để hệ thống cấp role CASHIER. Cấp tài khoản trực tiếp P0.4 và cấp tài khoản USER vẫn theo quy tắc hiện hành. Xem [đăng ký thủ quỹ](DECISIONS.md#đăng-ký-thủ-quỹ).

## Phạm vi nghiệm thu P0.4

P0.4 đối chiếu US01–US04 và TS01. ADMIN cấp tài khoản CASHIER theo D03. Hồ sơ cá nhân giới hạn ở tên hiển thị và liên hệ tùy chọn. Đổi/reset mật khẩu, khóa và xóa mềm vô hiệu hóa phiên cũ. Ưu tiên backlog và trạng thái duyệt của nhóm theo bảng truy vết bên dưới. Xem [quyết định và câu hỏi mở](DECISIONS.md).

## Phạm vi nghiệm thu P0.3

- **US15–US17, US20** Kiểm tra thu từng phần và thu đủ, tra cứu trạng thái, nhất quán số tiền ở khoản/kỳ/dashboard/báo cáo, phiếu và công nợ theo hộ. Giao dịch đã đảo chỉ còn giá trị lịch sử.
- **US18** Áp dụng quyết định Q06 của BRS. Giữ bút toán đảo lịch sử, chưa mở nghiệp vụ hủy hoặc hoàn tiền mới.
- **US19** Gửi lại cùng UUID và nội dung trả đúng bản ghi. Hai yêu cầu đồng thời cùng UUID chỉ tạo một giao dịch. Hai UUID khác nhau vẫn có thể cùng số tiền nếu hợp lệ.
- **TS04** Bằng chứng audit và rollback khi không thể lưu audit. Kết thúc mã chưa ghi tiền được truy vết riêng. UI nghiệp vụ không cấp thao tác sửa/xóa nhật ký.
- **TS05** Lưu UUID theo tài khoản trước khi gửi. Mất phản hồi, chuyển trang, reload, đóng tab và hết phiên đều có thể đối soát lại. Chỉ hiện thành công khi máy chủ xác nhận. Bản xem lại giữ nội dung trong bộ nhớ của biểu mẫu và chỉ gửi lại khi thủ quỹ bấm xác nhận.

## Phạm vi nghiệm thu P0.2

- **US10** Quản lý phí bắt buộc trong danh mục và giữ quỹ tự nguyện theo thiết kế BRS. Tra cứu, ngừng áp dụng và kiểm tra khoản lịch sử vẫn giữ nguyên.
- **US11** Phí dịch vụ và quản lý theo AREA, phí cố định FLAT, kiểm tra giá không hợp lệ hoặc trùng tháng, giữ số tiền lịch sử khi thêm phiên bản.
- **US13** Tạo và phát sinh bổ sung theo hộ hợp lệ, liệt kê khoản đã lập và lý do bỏ qua, chặn chốt kỳ rỗng hoặc chưa xác nhận cảnh báo. Giữ khóa chống trùng và thu tiếp sau chốt.
- **US14** Một thông báo mỗi hộ theo kỳ, xem trước có đánh dấu và chỉ phát hành sau chốt. Phân biệt số gốc, đã thanh toán, còn nộp tại thời điểm lập, với bản in và CSV.
- **US17–US20** Đối chiếu số dư và tình trạng nộp theo hộ/căn/kỳ, loại khoản góp và giao dịch lịch sử đã đảo, giữ nợ hộ cũ khi đổi hộ. Kiểm tra truy cập chưa đăng nhập.

## Phạm vi nghiệm thu P0.1

- **US05-AC01/02**: tạo căn duy nhất, áp dụng quy tắc diện tích BRS, liên kết hộ khi thêm thành viên đầu tiên, từ chối mã trùng. Khi căn đổi hộ, giữ công nợ của hộ gốc.
- **US06-AC01/02**: tạo, xem và sửa hồ sơ theo quyền. Kiểm tra lỗi theo trường bắt buộc và kiểm tra việc chuyển chủ hộ trong cùng hộ.
- **US07-AC01/02**: ghi và xem bốn loại biến động. Tính theo thời hạn, chặn ngày sai và chồng lấn. Phân biệt chuyển đi với xóa mềm. Kiểm tra căn còn người, người cuối chuyển đi và hộ mới.
- **US08-AC01/02**: kiểm tra CSV đã lọc, quyền ADMIN, tập trường và nhật ký xuất. Nghiệp vụ xác minh yêu cầu cơ quan nhận dữ liệu do BQT thực hiện theo quy trình nhóm duyệt.
- **US09-AC01/02**: tìm theo mã căn, mã nhân khẩu hoặc tên và kiểm tra kết quả rỗng thật. Xem [tiến độ](PROGRESS.md) để biết phạm vi đã chạy.

Bản hiện hành theo BRS FINAL 2.0. Xem [đối chiếu mã BRS](BRS_GAPS.md) và [quyết định](DECISIONS.md). Bảng workbook dưới đây giữ ưu tiên và trạng thái gốc để truy vết. Ví dụ US18 đề xuất hủy giao dịch ở backlog cũ, còn Q06 trong BRS loại thao tác đó.

## Nguồn và phạm vi

- [Đề tài bài tập lớn](De%20tai%20bai%20tap%20lon.pdf), trang PDF 1–3. V1 quản lý khoản thu theo hộ, tra cứu và thống kê, căn hộ, cư trú và đăng nhập bằng tài khoản được cung cấp. Phí gửi xe và thu hộ điện, nước, internet thuộc v2. Nhóm tạm diễn giải luồng đăng ký là cấp tài khoản.
- [Báo cáo BT01 P01/P02 nhóm 23](BT01_P01_P02_Group23.pdf), trang 1–3. Tài liệu mô tả vai trò và trách nhiệm của con người khi dùng AI trong vòng đời dự án.
- [BT01 P03 nhóm 23](BT01_P03_Group23.xlsx) là căn cứ cho 43 RAW, 8 NFR, 7 Epic, 21 Feature, 27 US, 7 TS và 68 AC. Cả 34 mục Backlog ở trạng thái “Chưa duyệt”.
- [Tài liệu bài tập](Tai%20lieu%20bai%20tap.pdf). Trang 6–8 nêu bối cảnh, 9–39 hướng dẫn vòng đời và quản lý dự án, 40–50 phân tích yêu cầu, 51–85 kiến trúc và giao diện, 86–95 xây dựng, 96–116 kiểm thử.
- Xem [kiến trúc](ARCHITECTURE.md) để đối chiếu với template giảng viên.

V1 phục vụ Ban quản trị và thủ quỹ. Phí dịch vụ và phí quản lý bắt buộc tính từ diện tích và đơn giá hiệu lực. Đợt đóng góp tự nguyện ghi số tiền thực nhận. Thống kê công nợ dùng các khoản bắt buộc. US25–27 giữ ưu tiên gốc “Won’t v1” trong backlog. Phần mở rộng của ba story đã triển khai theo yêu cầu ngày 13/12/2026, xem đầu tài liệu và [tiến độ](PROGRESS.md). Các câu hỏi về giá thật, căn trống, quyền và dữ liệu cá nhân nằm trong [quyết định](DECISIONS.md).

## Story và Backlog

Bảng ghép hai sheet theo ID, giữ ưu tiên và Sprint từ nguồn.

| Story | Nhu cầu | Epic / Feature | RAW | MoSCoW | Sprint | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| US01 | Là thành viên BQT, tôi muốn đăng nhập bằng tài khoản được cấp để truy cập hệ thống quản lý. | EP01 / FE01 | RAW-019 | Must | 1 | Chưa duyệt |
| US02 | Là quản trị viên được ủy quyền, tôi muốn cấp tài khoản cho nhân sự BQT để họ thực hiện nghiệp vụ đúng quyền. | EP01 / FE02 | RAW-022 | Must | 1 | Chưa duyệt |
| US03 | Là thành viên BQT, tôi muốn đổi mật khẩu của mình để bảo vệ tài khoản. | EP01 / FE03 | RAW-021 | Must | 1 | Chưa duyệt |
| US04 | Là thành viên BQT, tôi muốn xem và sửa trường liên hệ được phép để thông tin tài khoản chính xác. | EP01 / FE03 | RAW-020 | Should | 4 | Chưa duyệt |
| US05 | Là BQT, tôi muốn tạo căn hộ và gắn hộ đang quản lý để xác định đối tượng của khoản thu. | EP02 / FE04 | RAW-001, RAW-002 | Must | 1 | Chưa duyệt |
| US06 | Là BQT, tôi muốn thêm người vào một hộ để hồ sơ nhân khẩu phản ánh thực tế. | EP02 / FE05 | RAW-003 | Must | 1 | Chưa duyệt |
| US07 | Là BQT, tôi muốn ghi nhận đến, đi, tạm trú và tạm vắng để có lịch sử cư trú theo thời gian. | EP02 / FE06 | RAW-004, RAW-005 | Must | 2 | Chưa duyệt |
| US08 | Là BQT, tôi muốn xuất danh sách cư dân theo tiêu chí để trả lời yêu cầu hợp lệ của cơ quan chức năng. | EP02 / FE07 | RAW-006, RAW-025 | Should | 4 | Chưa duyệt |
| US09 | Là BQT, tôi muốn tìm căn hộ hoặc người theo thông tin được phép để xử lý yêu cầu nhanh. | EP05 / FE15 | RAW-032 | Should | 4 | Chưa duyệt |
| US10 | Là BQT, tôi muốn quản lý danh mục khoản thu để sử dụng thống nhất khi lập kỳ thu. | EP03 / FE08 | RAW-007 | Must | 1 | Chưa duyệt |
| US11 | Là BQT, tôi muốn đặt đơn giá theo m² và ngày hiệu lực để lập khoản phải thu đúng kỳ. | EP03 / FE09 | RAW-008, RAW-009, RAW-028 | Must | 2 | Chưa duyệt |
| US12 | Là BQT, tôi muốn mở một đợt đóng góp tự nguyện để ghi nhận người tham gia và số tiền thực nhận. | EP03 / FE10 | RAW-010 | Must | 2 | Chưa duyệt |
| US13 | Là BQT, tôi muốn lập danh sách khoản phải thu từng hộ theo tháng để bắt đầu thu phí. | EP03 / FE11 | RAW-011, RAW-035 | Must | 2 | Chưa duyệt |
| US14 | Là BQT, tôi muốn lấy danh sách thông báo thu để thông tin số tiền cần đóng tới từng hộ. | EP03 / FE11 | RAW-012 | Should | 2 | Chưa duyệt |
| US15 | Là thủ quỹ, tôi muốn ghi nhận số tiền nhận cho khoản phải thu để số dư được cập nhật. | EP04 / FE12 | RAW-013, RAW-030 | Must | 3 | Chưa duyệt |
| US16 | Là thủ quỹ, tôi muốn tạo biên nhận sau khi thu thành công để hộ có chứng từ đối chiếu. | EP04 / FE13 | RAW-014, RAW-031 | Should | 4 | Chưa duyệt |
| US17 | Là BQT, tôi muốn xem khoản đã thu và còn phải thu theo căn hộ, kỳ để theo dõi tình hình thu. | EP04 / FE14 | RAW-015 | Must | 3 | Chưa duyệt |
| US18 | Là người có quyền, tôi muốn điều chỉnh giao dịch thu sai để số liệu đúng và vẫn truy được lịch sử. | EP04 / FE14 | RAW-026 | Should | 4 | Chưa duyệt |
| US19 | Là thủ quỹ, tôi muốn được cảnh báo khi ghi trùng để tránh thu và cập nhật hai lần. | EP04 / FE12 | RAW-027 | Should | 3 | Chưa duyệt |
| US20 | Là BQT, tôi muốn lọc khoản thu theo căn và kỳ để trả lời thắc mắc của hộ. | EP05 / FE15 | RAW-016 | Must | 3 | Chưa duyệt |
| US21 | Là BQT, tôi muốn xem tổng đóng góp theo đợt để biết tình hình các quỹ tự nguyện. | EP05 / FE16 | RAW-017 | Must | 4 | Chưa duyệt |
| US22 | Là BQT, tôi muốn xem tổng phải thu, đã thu và còn thu theo kỳ để nắm hiện trạng. | EP05 / FE16 | RAW-018 | Must | 4 | Chưa duyệt |
| US23 | Là BQT, tôi muốn xem tổng giao dịch thu theo ngày và người nhập để đối soát sổ. | EP05 / FE16 | RAW-033 | Could | 4 | Chưa duyệt |
| US24 | Là BQT, tôi muốn quyền truy cập theo vai trò để người dùng chỉ thao tác trên dữ liệu được phép. | EP06 / FE17 | RAW-029, RAW-037 | Must | 1 | Chưa duyệt |
| US25 | Là BQT, tôi muốn tính phí xe theo phương tiện đã đăng ký để thu trong bản mở rộng. | EP07 / FE19 | RAW-023 | Won’t v1 | Sau v1 | Chưa duyệt |
| US26 | Là BQT, tôi muốn nhập các khoản điện, nước, internet từ thông báo nhà cung cấp để thu hộ. | EP07 / FE20 | RAW-024 | Won’t v1 | Sau v1 | Chưa duyệt |
| US27 | Là cư dân, tôi muốn xem thông tin của căn mình sau khi được cấp quyền để tự kiểm tra. | EP07 / FE21 | RAW-034 | Won’t v1 | Sau v1 | Chưa duyệt |
| TS01 | Là BQT, tôi muốn mật khẩu và phiên được bảo vệ để tránh lộ dữ liệu. | EP06 / FE18 | RAW-036 | Must | 1 | Chưa duyệt |
| TS02 | Là BQT, tôi muốn các màn tra cứu hoạt động nhanh để làm việc hằng ngày. | EP06 / FE18 | RAW-038 | Should | 4 | Chưa duyệt |
| TS03 | Là BQT, tôi muốn có bản sao lưu để khôi phục dữ liệu sau sự cố. | EP06 / FE18 | RAW-039 | Must | 3 | Chưa duyệt |
| TS04 | Là BQT, tôi muốn lưu vết thay đổi nhạy cảm để điều tra sai lệch. | EP06 / FE18 | RAW-040 | Must | 2 | Chưa duyệt |
| TS05 | Là BQT, tôi muốn được báo khi dịch vụ thất bại để không nhầm là thu thành công. | EP06 / FE18 | RAW-041 | Should | 4 | Chưa duyệt |
| TS06 | Là BQT, tôi muốn giao diện làm việc được trên cấu hình thiết bị thống nhất để dễ sử dụng. | EP06 / FE18 | RAW-042 | Should | 4 | Chưa duyệt |
| TS07 | Là BQT, tôi muốn chỉ lưu và xuất dữ liệu cần thiết để hạn chế lộ thông tin. | EP06 / FE18 | RAW-043 | Must | 4 | Chưa duyệt |

## Tiêu chí nghiệm thu Given / When / Then

| AC ID | Story ID | Given | When | Then |
| --- | --- | --- | --- | --- |
| US01-AC01 | US01 | Tài khoản hợp lệ và đang hoạt động | Người dùng nhập đúng thông tin đăng nhập | Hệ thống tạo phiên đăng nhập và mở màn hình đúng quyền. |
| US01-AC02 | US01 | Mật khẩu không đúng | Người dùng gửi yêu cầu đăng nhập | Hệ thống từ chối và hiển thị lỗi chung, không tiết lộ tài khoản có tồn tại. |
| US02-AC01 | US02 | Quản trị viên đã đăng nhập | Tạo tài khoản với định danh chưa tồn tại và vai trò hợp lệ | Hệ thống lưu tài khoản ở trạng thái được quy định và ghi lại người cấp. |
| US02-AC02 | US02 | Định danh đã tồn tại | Quản trị viên gửi thông tin cấp tài khoản | Hệ thống báo trùng và không tạo bản ghi thứ hai. |
| US03-AC01 | US03 | Đã đăng nhập và nhập đúng mật khẩu hiện tại | Gửi mật khẩu mới thỏa chính sách | Hệ thống cập nhật mật khẩu và yêu cầu dùng mật khẩu mới ở lần đăng nhập sau. |
| US03-AC02 | US03 | Mật khẩu hiện tại sai | Gửi yêu cầu đổi mật khẩu | Hệ thống từ chối và không thay đổi mật khẩu. |
| US04-AC01 | US04 | Đã đăng nhập | Cập nhật trường liên hệ hợp lệ và lưu | Hệ thống hiển thị giá trị mới trong hồ sơ của chính tài khoản. |
| US04-AC02 | US04 | Người dùng yêu cầu sửa vai trò của mình | Gửi biểu mẫu hồ sơ cá nhân | Hệ thống không cho đổi vai trò qua biểu mẫu này. |
| US05-AC01 | US05 | Mã căn chưa tồn tại và diện tích lớn hơn 0 | BQT lưu căn hộ và thông tin hộ | Hệ thống tạo hồ sơ duy nhất, gắn mã căn và lưu diện tích. |
| US05-AC02 | US05 | Mã căn đã tồn tại | BQT lưu thêm hồ sơ cùng mã | Hệ thống từ chối trùng mã và giữ dữ liệu cũ. |
| US06-AC01 | US06 | Căn hộ đã tồn tại và tài khoản có quyền | BQT lưu hồ sơ người với trường bắt buộc đã chốt | Hệ thống gắn người vào đúng căn hộ và hiển thị trong danh sách. |
| US06-AC02 | US06 | Thiếu một trường bắt buộc đã được xác nhận | BQT lưu hồ sơ | Hệ thống chỉ rõ trường thiếu và không tạo hồ sơ thiếu dữ liệu. |
| US07-AC01 | US07 | Có hồ sơ cư dân | Ghi biến động với loại và ngày hiệu lực | Hệ thống lưu sự kiện và cập nhật tình trạng hiện tại của người đó. |
| US07-AC02 | US07 | Ngày kết thúc trước ngày bắt đầu | BQT lưu một đợt tạm trú hoặc tạm vắng | Hệ thống từ chối và hiển thị lý do. |
| US08-AC01 | US08 | Tài khoản có quyền xuất và đã chọn tiêu chí | BQT yêu cầu xuất | Hệ thống xuất đúng các trường được phép, bộ lọc và ghi nhật ký xuất. |
| US08-AC02 | US08 | Tài khoản không có quyền xuất | Người dùng yêu cầu tệp | Hệ thống từ chối và không trả dữ liệu cư dân. |
| US09-AC01 | US09 | Có hồ sơ phù hợp | BQT tìm theo mã căn | Hệ thống chỉ hiển thị kết quả thuộc phạm vi quyền truy cập. |
| US09-AC02 | US09 | Không có hồ sơ phù hợp | BQT gửi truy vấn tìm kiếm | Hệ thống hiển thị trạng thái không tìm thấy, không phát sinh kết quả giả. |
| US10-AC01 | US10 | BQT có quyền cấu hình | Tạo loại khoản thu và chọn bắt buộc hoặc tự nguyện | Hệ thống lưu đúng tính chất khoản thu. |
| US10-AC02 | US10 | Loại khoản thu đang được kỳ đã chốt sử dụng | BQT yêu cầu xóa | Hệ thống bảo toàn lịch sử và chỉ cho ngừng áp dụng theo quy tắc đã duyệt. |
| US11-AC01 | US11 | Có diện tích A và đơn giá hiệu lực R cho tháng M | BQT lập phí dịch vụ hoặc phí quản lý tháng M | Hệ thống tính số tiền A × R và lưu đơn giá áp dụng cùng khoản phải thu. |
| US11-AC02 | US11 | Kỳ M đã chốt và đơn giá mới có hiệu lực sau M | BQT cập nhật đơn giá | Khoản phải thu của M không tự đổi; kỳ sau dùng mức mới. |
| US12-AC01 | US12 | Đợt đóng góp đang mở | BQT nhập khoản tiền một hộ tự nguyện góp | Hệ thống ghi khoản nhận vào đúng đợt và hộ. |
| US12-AC02 | US12 | Hộ không tham gia đóng góp | BQT xem danh sách nợ phí bắt buộc | Hệ thống không tính khoản tự nguyện thành nợ quá hạn. |
| US13-AC01 | US13 | Có diện tích, biểu phí và tháng chưa lập | BQT tạo kỳ thu | Hệ thống sinh khoản phí bắt buộc cho từng căn thuộc diện áp dụng và cho xem trước tổng. |
| US13-AC02 | US13 | Cùng kỳ đã được chốt | BQT bấm tạo lại | Hệ thống không tạo khoản trùng cho căn hộ và loại phí đó. |
| US14-AC01 | US14 | Kỳ thu đã chốt | BQT tạo thông báo cho một hộ | Hệ thống hiển thị loại phí, kỳ, từng số tiền và tổng cần đóng. |
| US14-AC02 | US14 | Kỳ còn ở trạng thái nháp | BQT yêu cầu gửi hoặc xuất thông báo chính thức | Hệ thống ngăn thông báo kỳ chưa chốt. |
| US15-AC01 | US15 | Khoản bắt buộc còn dư 300.000 đồng | Thủ quỹ ghi nhận đã thu 100.000 đồng | Hệ thống lưu giao dịch và cập nhật số còn phải thu thành 200.000 đồng. |
| US15-AC02 | US15 | Số tiền thanh toán không dương hoặc vượt dư mà không được phép | Thủ quỹ xác nhận thu | Hệ thống từ chối và không thay đổi số dư. |
| US16-AC01 | US16 | Giao dịch đã ghi thành công | Thủ quỹ mở biên nhận | Hệ thống hiển thị mã giao dịch, căn hộ, ngày, kỳ, khoản thu và số tiền. |
| US16-AC02 | US16 | Giao dịch không tồn tại hoặc đã hủy | Thủ quỹ yêu cầu biên nhận hợp lệ | Hệ thống không cấp chứng từ như giao dịch đang có hiệu lực. |
| US17-AC01 | US17 | Một căn có phí bắt buộc 500.000 đồng và đã thu 200.000 đồng | BQT xem kỳ đó | Hệ thống thể hiện đã thu 200.000 đồng, còn 300.000 đồng. |
| US17-AC02 | US17 | Đợt góp tự nguyện chưa có thanh toán | BQT xem nợ bắt buộc | Hệ thống không cộng khoản góp tự nguyện vào nợ. |
| US18-AC01 | US18 | Có giao dịch đã ghi và lý do điều chỉnh | Người có quyền hủy giao dịch | Hệ thống ghi sự kiện đảo giao dịch và cập nhật số dư đúng, giữ bản gốc. |
| US18-AC02 | US18 | Người không có quyền | Yêu cầu hủy giao dịch | Hệ thống từ chối và không sửa khoản thu. |
| US19-AC01 | US19 | Cùng một yêu cầu thu đã được hệ thống ghi nhận | Trình duyệt gửi lại cùng mã thao tác | Hệ thống trả về giao dịch cũ và không tăng số đã thu lần hai. |
| US19-AC02 | US19 | Hai khoản thu khác nhau có cùng số tiền | Thủ quỹ ghi nhận với mã thao tác khác | Hệ thống xử lý từng khoản đúng độc lập. |
| US20-AC01 | US20 | Có khoản thu của căn A trong kỳ M | BQT lọc đúng căn A và kỳ M | Hệ thống hiển thị các khoản thuộc bộ lọc và trạng thái thanh toán. |
| US20-AC02 | US20 | BQT chưa đăng nhập | Yêu cầu đường dẫn tra cứu | Hệ thống không hiển thị dữ liệu và yêu cầu đăng nhập. |
| US21-AC01 | US21 | Đợt A có 2 khoản hợp lệ 100.000 và 200.000 đồng | BQT xem thống kê A | Hệ thống báo tổng đã nhận 300.000 đồng và 2 lượt ghi nhận. |
| US21-AC02 | US21 | Một khoản góp A đã hủy hợp lệ | BQT xem lại thống kê A | Hệ thống loại khoản đã hủy khỏi tổng hiệu lực nhưng giữ lịch sử. |
| US22-AC01 | US22 | Kỳ M có tổng phí bắt buộc 1.000.000 đồng và thu hiệu lực 600.000 đồng | BQT xem thống kê kỳ M | Hệ thống hiển thị còn phải thu 400.000 đồng. |
| US22-AC02 | US22 | Có khoản đóng góp tự nguyện trong M | BQT xem báo cáo phí bắt buộc | Hệ thống tách số đóng góp tự nguyện, không cộng vào khoản phải thu bắt buộc. |
| US23-AC01 | US23 | Ngày D có nhiều giao dịch hợp lệ | BQT lọc ngày D | Hệ thống báo tổng số giao dịch và tổng tiền hiệu lực của ngày D. |
| US23-AC02 | US23 | Giao dịch được hủy sau khi thu | BQT xem bảng đối soát | Hệ thống thể hiện riêng giao dịch hủy và số tiền ròng. |
| US24-AC01 | US24 | Tài khoản chỉ có quyền ghi nhận thu | Người dùng yêu cầu thay đổi đơn giá | Máy chủ từ chối và biểu phí không thay đổi. |
| US24-AC02 | US24 | Tài khoản có quyền cấu hình biểu phí | Người dùng lưu đơn giá hợp lệ | Máy chủ cho phép và ghi người sửa vào nhật ký. |
| US25-AC01 | US25 | Có phương tiện hợp lệ và đơn giá đã chốt | BQT lập kỳ phí gửi xe | Hệ thống tính theo số phương tiện và mức phí hiệu lực. |
| US25-AC02 | US25 | Mức ô tô chưa được BQT xác nhận | Nhóm chuẩn bị cấu hình phí | Không mặc định dùng số tiền mơ hồ từ đề làm đơn giá thật. |
| US26-AC01 | US26 | Nhà cung cấp gửi khoản của căn A và kỳ M | BQT nhập hóa đơn thu hộ | Hệ thống liên kết đúng căn, dịch vụ và kỳ. |
| US26-AC02 | US26 | Không có thông báo đầu vào | BQT lập phí tiện ích | Hệ thống không tự suy tính sản lượng hoặc số tiền. |
| US27-AC01 | US27 | Tài khoản cư dân đã được liên kết căn A | Cư dân mở hồ sơ | Hệ thống chỉ hiển thị dữ liệu căn A được phép xem. |
| US27-AC02 | US27 | Cư dân yêu cầu dữ liệu căn B | Gửi yêu cầu trực tiếp đến hệ thống | Máy chủ từ chối và không trả chi tiết căn B. |
| TS01-AC01 | TS01 | Bản ghi mật khẩu lưu trong cơ sở dữ liệu | Kiểm tra cấu hình hệ thống | Không có mật khẩu thuần văn bản; mật khẩu được băm bằng thuật toán phù hợp. |
| TS01-AC02 | TS01 | Phiên đăng nhập hết hạn | Truy cập API yêu cầu xác thực | Máy chủ từ chối cho tới khi xác thực lại. |
| TS02-AC01 | TS02 | Bộ dữ liệu kiểm thử 10.000 hồ sơ, hạ tầng được thống nhất | Chạy 100 truy vấn tra cứu mã căn | 95% phản hồi trong 3 giây theo phương án đo đã duyệt. |
| TS02-AC02 | TS02 | Không đạt ngưỡng trong kiểm thử | Nhóm hoàn thiện nghiệm thu | Đánh dấu chưa đạt và đề xuất tối ưu; ngưỡng đang chờ duyệt. |
| TS03-AC01 | TS03 | Có bản sao lưu thử nghiệm | Người quản trị thực hiện phục hồi ở môi trường kiểm thử | Số hồ sơ và giao dịch khớp nguồn sao lưu mẫu. |
| TS03-AC02 | TS03 | Sao lưu được cấu hình | Đến lịch thử nghiệm sao lưu | Hệ thống lưu tình trạng thành công hoặc thất bại để kiểm tra. |
| TS04-AC01 | TS04 | Người có quyền đổi biểu phí hoặc hủy giao dịch | Thực hiện và lưu thành công | Nhật ký chứa người thao tác, thời điểm, đối tượng và hành động. |
| TS04-AC02 | TS04 | Người dùng thường mở màn hình báo cáo | Đọc dữ liệu | Hệ thống không cho sửa/xóa bản ghi nhật ký qua giao diện thông thường. |
| TS05-AC01 | TS05 | Kết nối máy chủ bị gián đoạn trước khi xác nhận | Thủ quỹ gửi giao dịch thu | Giao diện hiển thị chưa xác nhận, không khẳng định đã thu. |
| TS05-AC02 | TS05 | Máy chủ hoạt động lại | Thủ quỹ kiểm tra mã thao tác | Chỉ có một kết quả giao dịch hợp lệ hoặc trạng thái lỗi rõ ràng. |
| TS06-AC01 | TS06 | Danh sách trình duyệt và kích thước đã được duyệt | Chạy kịch bản đăng nhập, tìm và thu phí | Các thao tác chính hiển thị đủ trường và hoàn tất được. |
| TS06-AC02 | TS06 | Độ rộng màn hình nhỏ theo mức hỗ trợ | Mở biểu mẫu thu phí | Không mất nút xác nhận hay thông báo lỗi. |
| TS07-AC01 | TS07 | Vai trò không được xem trường cá nhân nhạy cảm | Mở danh sách hoặc gọi API | Máy chủ không trả trường đó trong phản hồi. |
| TS07-AC02 | TS07 | BQT xuất dữ liệu theo yêu cầu hợp lệ | Thực hiện xuất | Hệ thống ghi người xuất, thời điểm, tiêu chí và nhóm trường đã xuất. |

## Truy vết RAW → Epic → Feature → Story → AC

| RAW ID | Epic | Feature | Story | Acceptance Criteria | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| RAW-001 | EP02 | FE04 | US05 | US05-AC01, US05-AC02 |  |
| RAW-002 | EP02 | FE04 | US05 | US05-AC01, US05-AC02 |  |
| RAW-003 | EP02 | FE05 | US06 | US06-AC01, US06-AC02 |  |
| RAW-004 | EP02 | FE06 | US07 | US07-AC01, US07-AC02 |  |
| RAW-005 | EP02 | FE06 | US07 | US07-AC01, US07-AC02 |  |
| RAW-006 | EP02 | FE07 | US08 | US08-AC01, US08-AC02 |  |
| RAW-007 | EP03 | FE08 | US10 | US10-AC01, US10-AC02 |  |
| RAW-008 | EP03 | FE09 | US11 | US11-AC01, US11-AC02 | 2.500–16.500 đồng/m²/tháng là khoảng mô tả, chưa phải đơn giá BlueMoon. |
| RAW-009 | EP03 | FE09 | US11 | US11-AC01, US11-AC02 | Đề ghi "từ 7.000 đồng/m²"; chờ chốt đơn giá. |
| RAW-010 | EP03 | FE10 | US12 | US12-AC01, US12-AC02 |  |
| RAW-011 | EP03 | FE11 | US13 | US13-AC01, US13-AC02 |  |
| RAW-012 | EP03 | FE11 | US14 | US14-AC01, US14-AC02 |  |
| RAW-013 | EP04 | FE12 | US15 | US15-AC01, US15-AC02 |  |
| RAW-014 | EP04 | FE13 | US16 | US16-AC01, US16-AC02 | Giả định đề xuất; đề chỉ đưa ví dụ giấy tờ thủ công. |
| RAW-015 | EP04 | FE14 | US17 | US17-AC01, US17-AC02 |  |
| RAW-016 | EP05 | FE15 | US20 | US20-AC01, US20-AC02 |  |
| RAW-017 | EP05 | FE16 | US21 | US21-AC01, US21-AC02 |  |
| RAW-018 | EP05 | FE16 | US22 | US22-AC01, US22-AC02 |  |
| RAW-019 | EP01 | FE01 | US01 | US01-AC01, US01-AC02 |  |
| RAW-020 | EP01 | FE03 | US04 | US04-AC01, US04-AC02 |  |
| RAW-021 | EP01 | FE03 | US03 | US03-AC01, US03-AC02 |  |
| RAW-022 | EP01 | FE02 | US02 | US02-AC01, US02-AC02 | Tạm hiểu quản trị viên cấp tài khoản; cần xác nhận. |
| RAW-023 | EP07 | FE19 | US25 | US25-AC01, US25-AC02 | 70.000 đồng/xe máy/tháng; mức ô tô ghi mơ hồ "1.200.000 nghìn đồng". |
| RAW-024 | EP07 | FE20 | US26 | US26-AC01, US26-AC02 |  |
| RAW-025 | EP02 | FE07 | US08 | US08-AC01, US08-AC02 | Đề xuất cách thực hiện của RAW-006, cần kiểm soát truy cập. |
| RAW-026 | EP04 | FE14 | US18 | US18-AC01, US18-AC02 | Không xóa dấu vết giao dịch tài chính. |
| RAW-027 | EP04 | FE12 | US19 | US19-AC01, US19-AC02 |  |
| RAW-028 | EP03 | FE09 | US11 | US11-AC01, US11-AC02 | Chờ quy tắc quyết toán. |
| RAW-029 | EP06 | FE17 | US24 | US24-AC01, US24-AC02 | Vai trò thực tế BQT/thủ quỹ cần xác minh. |
| RAW-030 | EP04 | FE12 | US15 | US15-AC01, US15-AC02 | Tạm chỉ nhận một khoản hoặc phần thanh toán; nhiều kỳ là Should. |
| RAW-031 | EP04 | FE13 | US16 | US16-AC01, US16-AC02 |  |
| RAW-032 | EP05 | FE15 | US09 | US09-AC01, US09-AC02 |  |
| RAW-033 | EP05 | FE16 | US23 | US23-AC01, US23-AC02 |  |
| RAW-034 | EP07 | FE21 | US27 | US27-AC01, US27-AC02 |  |
| RAW-035 | EP03 | FE11 | US13 | US13-AC01, US13-AC02 |  |
| RAW-036 | EP06 | FE18 | TS01 | TS01-AC01, TS01-AC02 |  |
| RAW-037 | EP06 | FE17 | US24 | US24-AC01, US24-AC02 |  |
| RAW-038 | EP06 | FE18 | TS02 | TS02-AC01, TS02-AC02 | Ngưỡng ≤3s/10.000 hồ sơ là ví dụ ở slide, chưa cam kết. |
| RAW-039 | EP06 | FE18 | TS03 | TS03-AC01, TS03-AC02 | Tần suất và RPO/RTO cần thống nhất. |
| RAW-040 | EP06 | FE18 | TS04 | TS04-AC01, TS04-AC02 |  |
| RAW-041 | EP06 | FE18 | TS05 | TS05-AC01, TS05-AC02 |  |
| RAW-042 | EP06 | FE18 | TS06 | TS06-AC01, TS06-AC02 |  |
| RAW-043 | EP06 | FE18 | TS07 | TS07-AC01, TS07-AC02 | Không tự khẳng định thời hạn 5 năm hay điều luật cụ thể. |

## Yêu cầu phi chức năng

| NFR ID | Mô tả yêu cầu phi chức năng | Loại NFR | Ghi chú |
| --- | --- | --- | --- |
| NFR-001 | Chặn truy cập trái phép và bảo vệ dữ liệu tài khoản. | Bảo mật | Mức đo, cách kiểm thử cần BQT duyệt. |
| NFR-002 | Phân quyền theo vai trò và phạm vi dữ liệu. | Phân quyền | Bao gồm kiểm tra quyền ở phía máy chủ. |
| NFR-003 | Đảm bảo tốc độ tra cứu khi khối lượng dữ liệu tăng. | Hiệu năng | Ngưỡng ≤3s/10.000 hồ sơ là ví dụ ở slide, chưa cam kết. |
| NFR-004 | Có khả năng sao lưu và khôi phục dữ liệu. | Sao lưu | Tần suất và RPO/RTO cần thống nhất. |
| NFR-005 | Lưu lịch sử thao tác quan trọng và người thực hiện. | Truy vết | Đặc biệt thay đổi phí, hồ sơ, giao dịch. |
| NFR-006 | Có thời gian vận hành và phương án xử lý lỗi hệ thống. | Vận hành | SLA chưa được đề bài công bố. |
| NFR-007 | Giao diện web dùng được trên thiết bị và trình duyệt phổ biến. | Tương thích | Danh sách trình duyệt và cỡ màn hình cần xác nhận. |
| NFR-008 | Chỉ thu thập dữ liệu cá nhân cần thiết, hạn chế xuất và lưu trữ. | Quản trị dữ liệu | Không tự khẳng định thời hạn 5 năm hay điều luật cụ thể. |

## Epic và Feature

| Epic ID | Tên Epic | Mô tả ngắn Epic | Feature ID | Tên Feature | Mô tả ngắn Feature |
| --- | --- | --- | --- | --- | --- |
| EP01 | Tài khoản và truy cập | BQT truy cập an toàn và quản lý tài khoản được cấp | FE01 | Xác thực đăng nhập | Đăng nhập và xác thực người dùng. |
| EP01 | Tài khoản và truy cập | BQT truy cập an toàn và quản lý tài khoản được cấp | FE02 | Cấp và quản lý tài khoản | Tạo và quản lý tài khoản được cấp. |
| EP01 | Tài khoản và truy cập | BQT truy cập an toàn và quản lý tài khoản được cấp | FE03 | Thông tin và mật khẩu cá nhân | Xem thông tin cá nhân và đổi mật khẩu. |
| EP02 | Căn hộ và nhân khẩu | Duy trì dữ liệu căn hộ, hộ và biến động cư trú để quản lý | FE04 | Căn hộ và hộ gia đình | Lưu căn hộ, diện tích và liên kết hộ gia đình. |
| EP02 | Căn hộ và nhân khẩu | Duy trì dữ liệu căn hộ, hộ và biến động cư trú để quản lý | FE05 | Hồ sơ nhân khẩu | Lưu người đang ở trong từng hộ. |
| EP02 | Căn hộ và nhân khẩu | Duy trì dữ liệu căn hộ, hộ và biến động cư trú để quản lý | FE06 | Biến động cư trú | Ghi nhận người đến, đi, tạm trú và tạm vắng. |
| EP02 | Căn hộ và nhân khẩu | Duy trì dữ liệu căn hộ, hộ và biến động cư trú để quản lý | FE07 | Cung cấp báo cáo cư dân | Lọc và cung cấp danh sách cư dân theo quyền. |
| EP03 | Danh mục và kỳ thu | Cấu hình loại phí, đơn giá, đợt đóng góp và lập kỳ thu | FE08 | Danh mục khoản thu | Tạo các loại khoản thu bắt buộc và tự nguyện. |
| EP03 | Danh mục và kỳ thu | Cấu hình loại phí, đơn giá, đợt đóng góp và lập kỳ thu | FE09 | Đơn giá và kỳ hiệu lực | Cấu hình đơn giá theo diện tích và kỳ hiệu lực. |
| EP03 | Danh mục và kỳ thu | Cấu hình loại phí, đơn giá, đợt đóng góp và lập kỳ thu | FE10 | Khoản đóng góp tự nguyện | Tạo đợt và ghi nhận đóng góp tự nguyện. |
| EP03 | Danh mục và kỳ thu | Cấu hình loại phí, đơn giá, đợt đóng góp và lập kỳ thu | FE11 | Lập kỳ và thông báo thu | Lập kỳ thu và chuẩn bị thông báo cho hộ. |
| EP04 | Ghi nhận thu phí | Ghi nhận khoản tiền, cấp chứng từ và kiểm soát sai sót | FE12 | Ghi nhận giao dịch | Ghi nhận khoản thanh toán, kiểm soát gửi trùng. |
| EP04 | Ghi nhận thu phí | Ghi nhận khoản tiền, cấp chứng từ và kiểm soát sai sót | FE13 | Biên nhận | Tạo biên nhận sau khi ghi thu thành công. |
| EP04 | Ghi nhận thu phí | Ghi nhận khoản tiền, cấp chứng từ và kiểm soát sai sót | FE14 | Công nợ và sửa sai | Xem khoản còn thu và xử lý giao dịch thu sai. |
| EP05 | Tra cứu và thống kê | Tìm hồ sơ, xem các khoản thu và thống kê cơ bản | FE15 | Tra cứu | Tìm căn hộ, cư dân hoặc khoản thu. |
| EP05 | Tra cứu và thống kê | Tìm hồ sơ, xem các khoản thu và thống kê cơ bản | FE16 | Báo cáo và đối soát | Thống kê khoản thu, khoản góp và đối soát. |
| EP06 | Chất lượng và kiểm soát | Bảo mật, tốc độ, sao lưu, nhật ký và quản trị dữ liệu | FE17 | Phân quyền | Kiểm soát thao tác theo vai trò được cấp. |
| EP06 | Chất lượng và kiểm soát | Bảo mật, tốc độ, sao lưu, nhật ký và quản trị dữ liệu | FE18 | Nền tảng và dữ liệu | Đáp ứng bảo mật, sao lưu, nhật ký và vận hành web. |
| EP07 | Mở rộng dịch vụ | Phí xe, thu hộ tiện ích và cổng cư dân sau v1 | FE19 | Phí gửi xe | Tính phí xe theo phương tiện ở giai đoạn sau. |
| EP07 | Mở rộng dịch vụ | Phí xe, thu hộ tiện ích và cổng cư dân sau v1 | FE20 | Thu hộ tiện ích | Nhập khoản điện, nước, internet để thu hộ ở giai đoạn sau. |
| EP07 | Mở rộng dịch vụ | Phí xe, thu hộ tiện ích và cổng cư dân sau v1 | FE21 | Cổng cư dân | Cho cư dân xem dữ liệu căn mình ở giai đoạn sau. |

## Yêu cầu thô và ghi chú xác minh

| RAW ID | Nội dung thô | Loại FR/NFR | Artefact sẽ chuẩn hóa | Ghi chú |
| --- | --- | --- | --- | --- |
| RAW-001 | Quản lý hồ sơ căn hộ: mã căn, tầng, diện tích. | FR | User Story US05 | Diện tích là đầu vào tính phí; trường cụ thể cần thống nhất. |
| RAW-002 | Liên kết căn hộ với hộ gia đình hoặc chủ sở hữu. | FR | User Story US05 | Cần xác minh một chủ sở hữu có nhiều căn hay không. |
| RAW-003 | Lưu thông tin người dân và nhân khẩu trong hộ. | FR | User Story US06 | Xác định trường cá nhân tối thiểu với BQT. |
| RAW-004 | Theo dõi hoạt động biến đổi nhân khẩu trong hộ. | FR | User Story US07 | Ngày hiệu lực và lịch sử thay đổi cần xác minh. |
| RAW-005 | Theo dõi tạm trú và tạm vắng của người dân. | FR | User Story US07 | Không tự suy diễn thủ tục pháp lý. |
| RAW-006 | Cung cấp thông tin căn hộ và nhân khẩu cho cơ quan chức năng khi được yêu cầu. | FR | User Story US08 | Hình thức cung cấp cần được duyệt. |
| RAW-007 | Quản lý thông tin các khoản thu phí và khoản đóng góp. | FR | User Story US10 | Các loại khoản thu phải được cấu hình. |
| RAW-008 | Tính phí dịch vụ chung cư theo diện tích căn hộ, thu bắt buộc theo tháng. | FR | User Story US11 | 2.500–16.500 đồng/m²/tháng là khoảng mô tả, chưa phải đơn giá BlueMoon. |
| RAW-009 | Tính phí quản lý chung cư theo diện tích, thu bắt buộc theo tháng. | FR | User Story US11 | Đề ghi "từ 7.000 đồng/m²"; chờ chốt đơn giá. |
| RAW-010 | Ghi nhận khoản đóng góp theo đợt và hoàn toàn tự nguyện. | FR | User Story US12 | Không coi khoản chưa đóng là nợ bắt buộc. |
| RAW-011 | Hằng tháng lập danh sách các khoản phí cần đóng cho từng hộ. | FR | User Story US13 | Quy tắc kỳ thu và căn hộ trống cần xác nhận. |
| RAW-012 | Gửi thông báo thu tiền tới các hộ gia đình. | FR | User Story US14 | Kênh gửi chưa nêu; tạm chọn in/xuất danh sách. |
| RAW-013 | Ghi nhận việc thu phí của hộ gia đình. | FR | User Story US15 | Hình thức thu tiền mặt/chuyển khoản chưa được chốt. |
| RAW-014 | Thay thế thao tác lập biên lai giấy trong luồng thu phí. | FR | User Story US16 | Giả định đề xuất; đề chỉ đưa ví dụ giấy tờ thủ công. |
| RAW-015 | Theo dõi số đã thu và số còn phải thu theo căn hộ, kỳ thu. | FR | User Story US17 | Nhu cầu tiềm ẩn để quản lý hiện trạng thu. |
| RAW-016 | Tra cứu, tìm kiếm thông tin khoản thu. | FR | User Story US20 | Bộ lọc gợi ý: căn hộ, kỳ, loại phí. |
| RAW-017 | Thống kê các khoản đóng góp. | FR | User Story US21 | Phải tách khoản tự nguyện khỏi phí bắt buộc. |
| RAW-018 | Thống kê cơ bản tình hình các khoản thu. | FR | User Story US22 | Chỉ tiêu chi tiết chờ BQT xác nhận. |
| RAW-019 | Đăng nhập bằng tài khoản được cung cấp trước khi truy cập. | FR | User Story US01 | Xung đột với luồng đăng ký tài khoản ở tr. 3. |
| RAW-020 | Quản lý thông tin cá nhân của tài khoản BQT. | FR | User Story US04 | Giới hạn trường thông tin được sửa. |
| RAW-021 | Thay đổi mật khẩu đăng nhập. | FR | User Story US03 | Cần xác minh chính sách mật khẩu. |
| RAW-022 | Có luồng nghiệp vụ đăng ký tài khoản. | FR | User Story US02 | Tạm hiểu quản trị viên cấp tài khoản; cần xác nhận. |
| RAW-023 | Tính phí gửi xe theo phương tiện đăng ký, theo tháng. | FR | User Story US25 | 70.000 đồng/xe máy/tháng; mức ô tô ghi mơ hồ "1.200.000 nghìn đồng". |
| RAW-024 | Thu hộ điện, nước, internet theo thông báo nhà cung cấp. | FR | User Story US26 | Không đưa vào tính phí v1. |
| RAW-025 | Xuất danh sách nhân khẩu theo điều kiện để đáp ứng yêu cầu hợp lệ. | FR | User Story US08 | Đề xuất cách thực hiện của RAW-006, cần kiểm soát truy cập. |
| RAW-026 | Sửa giao dịch ghi nhầm bằng thao tác hủy/điều chỉnh có lưu vết. | FR | User Story US18 | Không xóa dấu vết giao dịch tài chính. |
| RAW-027 | Ngăn ghi hai lần cùng một khoản thanh toán ngoài ý muốn. | FR | User Story US19 | Xác nhận khóa trùng nghiệp vụ với BQT. |
| RAW-028 | Thay đổi đơn giá khoản thu có ngày hiệu lực, không sửa kỳ đã chốt. | FR | User Story US11 | Chờ quy tắc quyết toán. |
| RAW-029 | Phân quyền quản trị và thu ngân đối với hồ sơ và khoản thu. | FR | User Story US24 | Vai trò thực tế BQT/thủ quỹ cần xác minh. |
| RAW-030 | Hỗ trợ thu từng phần và nhiều kỳ trong một lần thu. | FR | User Story US15 | Tạm chỉ nhận một khoản hoặc phần thanh toán; nhiều kỳ là Should. |
| RAW-031 | Sinh biên nhận có mã giao dịch, căn hộ, kỳ và số tiền. | FR | User Story US16 | Mẫu biên lai chính thức cần BQT duyệt. |
| RAW-032 | Tìm kiếm căn hộ hoặc cư dân theo thông tin được phép. | FR | User Story US09 | Đề nêu tra cứu nói chung; chi tiết bộ lọc là giả định. |
| RAW-033 | Đối soát tổng tiền đã thu theo khoảng thời gian. | FR | User Story US23 | Chưa nêu đối soát ngân hàng. |
| RAW-034 | Cư dân xem thông tin của chính căn hộ mình trên web. | FR | User Story US27 | Ví dụ slide, không suy ra phạm vi bắt buộc v1. |
| RAW-035 | Cho phép tạo danh sách kỳ thu định kỳ từ danh mục đã cấu hình. | FR | User Story US13 | Cần phân biệt nháp/chốt để tránh nhân đôi. |
| RAW-036 | Chặn truy cập trái phép và bảo vệ dữ liệu tài khoản. | NFR | Technical Story TS01 | Mức đo, cách kiểm thử cần BQT duyệt. |
| RAW-037 | Phân quyền theo vai trò và phạm vi dữ liệu. | NFR | User Story US24 | Bao gồm kiểm tra quyền ở phía máy chủ. |
| RAW-038 | Đảm bảo tốc độ tra cứu khi khối lượng dữ liệu tăng. | NFR | Technical Story TS02 | Ngưỡng ≤3s/10.000 hồ sơ là ví dụ ở slide, chưa cam kết. |
| RAW-039 | Có khả năng sao lưu và khôi phục dữ liệu. | NFR | Technical Story TS03 | Tần suất và RPO/RTO cần thống nhất. |
| RAW-040 | Lưu lịch sử thao tác quan trọng và người thực hiện. | NFR | Technical Story TS04 | Đặc biệt thay đổi phí, hồ sơ, giao dịch. |
| RAW-041 | Có thời gian vận hành và phương án xử lý lỗi hệ thống. | NFR | Technical Story TS05 | SLA chưa được đề bài công bố. |
| RAW-042 | Giao diện web dùng được trên thiết bị và trình duyệt phổ biến. | NFR | Technical Story TS06 | Danh sách trình duyệt và cỡ màn hình cần xác nhận. |
| RAW-043 | Chỉ thu thập dữ liệu cá nhân cần thiết, hạn chế xuất và lưu trữ. | NFR | Technical Story TS07 | Không tự khẳng định thời hạn 5 năm hay điều luật cụ thể. |
