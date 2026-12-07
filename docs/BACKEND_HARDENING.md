# P0.5 Backend Hardening

Cơ sở audit là `c57a81e`. Đối chiếu US01 và TS01 cho đăng nhập, phiên và quyền. TS04 liên quan đến khả năng truy vết và tách log vận hành khỏi audit nghiệp vụ. Đối chiếu hồi quy với các nhóm cư trú, lập kỳ và công nợ, thu và phục hồi giao dịch, vòng đời tài khoản ở P0.1–P0.4.

## Phát hiện và xử lý

| Mức | Phát hiện | Xử lý |
| --- | --- | --- |
| Cao | Mỗi yêu cầu đăng nhập hợp lệ về cấu trúc có thể chạy xác minh mật khẩu mà không có ngân sách theo nguồn. | Mặc định 30 lần mỗi 60 giây cho mỗi địa chỉ kết nối trên một tiến trình. Bộ đếm đồng bộ, tính cả lần thành công để giữ giới hạn công việc xác minh và tự hết hạn. Bảng có tối đa 4.096 nguồn. Khi hết ngân sách hoặc bảng đầy, trả 429, `LOGIN_RATE_LIMITED` và `Retry-After`. |
| Cao | API chưa giới hạn toàn bộ body JSON trước khi chuyển đến xử lý ghi. | Kiểm tra kích thước sau CSRF và phân quyền, chặn body JSON vượt 64 KiB kể cả khi gửi chunked. Kiểm tra độ dài công bố cho mọi kiểu nội dung tại cùng lớp. Tắt multipart vì API hiện tại dùng JSON và giới hạn form parser của Tomcat ở 64 KiB. |
| Cao | Backend dùng Spring Boot 3.4.3 và Tomcat 10.1.36. Dòng Spring Boot 3.4 đã hết hỗ trợ OSS và Apache công bố các bản vá Tomcat sau phiên bản này. | Cần chốt đợt nâng cấp phụ thuộc và chạy lại toàn bộ hồi quy Spring Security, Jackson, Flyway và MySQL. [Thông báo Spring Boot 3.4.13](https://spring.io/blog/2025/12/18/spring-boot-3-4-13-available-now/) · [Bản tin bảo mật Apache Tomcat 10](https://tomcat.apache.org/security-10.html) |
| Trung bình | ID lỗi do từng nơi tạo và lỗi ngoài MVC có thể đi qua trang lỗi mặc định hoặc log exception thô. | Tạo UUID ở đầu mỗi request API. Dùng cùng giá trị cho `X-Request-ID`, `requestId` của lỗi và log lỗi máy chủ. Dùng chung bộ ghi lỗi JSON, phân loại lỗi DB 503 và lỗi bất ngờ 500. Các log P0.5 chỉ ghi ID, status và loại exception khi có. Tắt log chi tiết request, SQL và thông báo thô từ nhóm logger JDBC/Tomcat được rà soát. |
| Trung bình | Cookie chạy local qua HTTP cần cấu hình riêng cho triển khai HTTPS. | Giữ timeout 30 phút, `HttpOnly`, `SameSite=Lax`, thêm tracking chỉ qua cookie và `Referrer-Policy: no-referrer`. Profile `prod` bật `Secure` và yêu cầu cấu hình DB tường minh. Giữ cơ chế đổi session ID và token CSRF sau đăng nhập, vô hiệu phiên theo revision và security headers mặc định của Spring. |
| Trung bình | Hợp đồng JSON yêu cầu một tài liệu nhưng parser có thể dừng sau tài liệu đầu. | Trả 400 `INVALID_JSON` nếu còn token JSON dư. Đối chiếu `@Valid` ở các lối vào ghi, giới hạn trường DTO, số tiền, phân trang và kiểm tra ở service. Giữ các quy tắc nghiệp vụ và tập trường đang được chấp nhận. |

## Tương thích và giới hạn

- Các route, quyền, DTO trả về khi thành công và mã lỗi nghiệp vụ hiện hành tiếp tục áp dụng. Frontend hiện dùng nhánh xử lý chung cho phản hồi lỗi JSON. 413 và 429 dùng cùng bốn trường lỗi. JSON nhiều tài liệu được xử lý qua mã `INVALID_JSON` đã có. Một số lỗi HTTP do Spring MVC hoặc container tự phát sinh vẫn dùng định dạng hiện hành, bao gồm lỗi trước khi request đến filter.
- Nguồn cho rate limit là địa chỉ kết nối của servlet. Header chuyển tiếp do client gửi không ảnh hưởng tới bộ đếm. Thiết bị sau NAT hoặc cùng reverse proxy có thể dùng chung ngân sách. Khi triển khai nhiều instance hoặc cần địa chỉ client qua proxy, nhóm cần chốt giới hạn ở tầng biên và mô hình proxy tin cậy. Bộ đếm hiện nằm trong RAM và hết hiệu lực khi khởi động lại. Phiên CSRF vẫn sử dụng bộ nhớ session cục bộ, vì vậy hạ tầng công khai cần chốt giới hạn tạo phiên và thời gian nhận request tại tầng biên.
- Review SQL trong repository và service tập trung vào tham số truy vấn, phạm vi truy cập và transaction ghi. Thay đổi P0.5 nằm ở lớp HTTP, cấu hình và kiểm thử. Phân loại riêng lỗi vi phạm ràng buộc DB khỏi nhóm 503 hiện tại hoặc thống nhất một định dạng lỗi framework cần review với client. Chưa xác định nhu cầu thay đổi schema để triển khai P0.5.
- Giữ V1–V11 và quy trình migration của Uyên. Các fixture do smoke tạo nằm trong schema kiểm thử, dùng tài khoản runtime và Flyway riêng. Nhánh `feat/database-demo` có thể tiếp tục dùng cấu hình local. Cần chạy lại smoke tích hợp khi hai nhánh gặp nhau ở PR.

## Chạy kiểm thử P0.5

Chạy `.\mvnw.cmd test` trong `backend`. Với smoke HTTP, khởi động backend mới trên schema kiểm thử và đặt `BLUEMOON_SECURITY_LOGIN_MAX_ATTEMPTS=3`, `BLUEMOON_SECURITY_LOGIN_WINDOW_SECONDS=10`. Đặt `SMOKE_ADMIN_LOGIN` và `SMOKE_ADMIN_PASSWORD` cho tài khoản giả lập, rồi chạy từ thư mục gốc.

```powershell
python tests/p05_backend_hardening_smoke.py --base http://127.0.0.1:18085
```

Để kiểm tra cookie Secure và HSTS, dùng profile `prod` trên backend HTTPS thử nghiệm và truyền `--base https://127.0.0.1:18085 --ca-file <đường-dẫn-PEM>` nếu dùng CA kiểm thử. Xem kết quả đã chạy ở [tiến độ](PROGRESS.md).
