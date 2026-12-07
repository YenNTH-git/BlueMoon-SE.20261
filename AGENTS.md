# Hướng dẫn làm việc với BlueMoon

- Dự án nhóm 23, Kỹ thuật phần mềm, Đại học Bách khoa Hà Nội. Đọc [README](README.md), [yêu cầu](docs/REQUIREMENTS.md), [quyết định](docs/DECISIONS.md) và [tiến độ](docs/PROGRESS.md) trước khi sửa.
- Bám mã US/TS và AC trong workbook. Ưu tiên Must của v1, giữ nguyên ưu tiên gốc của backlog và ghi rõ thay đổi được nhóm duyệt. Tra cứu đề gốc nếu có mâu thuẫn. Ghi câu hỏi mở vào DECISIONS.
- Dùng ReactJS, Java 17 Spring Boot, Maven Wrapper và MySQL local. Trên PowerShell dùng `.\mvnw.cmd` trong backend. Dùng migration có phiên bản và biến môi trường cho cấu hình nhạy cảm.
- Kiểm tra phân quyền ở máy chủ. Dùng kiểu số thập phân cho tính phí và giao dịch DB cho thao tác thu, hủy và chốt kỳ. Dùng hồ sơ giả lập khi demo.
- Trước bàn giao, chạy kiểm tra phù hợp ở lối vào thực tế, đối chiếu AC và cập nhật PROGRESS. Chỉ đánh dấu đạt khi có bằng chứng chạy kiểm thử. Nhóm chịu trách nhiệm duyệt thiết kế, mã và kết quả AI theo BT01 P01/P02.

## Quản lý Git

- Mỗi thành viên làm trên nhánh riêng tạo từ `origin/main` đã cập nhật. Đồng bộ bằng `git fetch origin` và `git merge origin/main` trước khi review. Khi sửa cùng route, hợp đồng API hay migration, thống nhất qua PR và chạy lại các AC liên quan. Xem [phân công hiện hành](docs/TEAM_ASSIGNMENT.md).
- Chạy smoke có ghi dữ liệu trên MySQL kiểm thử cô lập. Dùng hai tài khoản theo [hướng dẫn MySQL](docs/DATABASE.md) và giữ nguyên migration đã phát hành.

- Chia công việc thành các đơn vị nhỏ có ý nghĩa. Sau khi hoàn thành một chức năng, API, màn hình, migration, nhóm test, bản sửa lỗi hoặc tài liệu, kiểm tra chất lượng, commit và push GitHub. Một chức năng lớn có thể chia thành commit backend, frontend, kiểm thử và tài liệu.
- Không gom cả Sprint vào một commit. Không tạo commit rỗng hoặc thay đổi vô nghĩa để tăng số lượng commit.
- Dùng Conventional Commits với các loại `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`. Viết commit message bằng tiếng Anh, rõ ràng và đúng nội dung.
- Chủ động dùng Git qua terminal. Sau mỗi phần việc hoàn thành, kiểm tra thay đổi, tạo commit có ý nghĩa, push ngay và xác minh SHA trên GitHub trước khi tiếp tục phần tiếp theo. Kiểm tra lịch sử và diff để tránh commit trùng. Áp dụng xuyên suốt dự án.

### Ghi nhận tác giả và xuất bản

- Có thể commit và push bằng danh tính Git đã xác minh của `YenNTH-git` cho phần việc do chủ repository và trợ lý triển khai theo yêu cầu của chủ repository. Giữ nguyên thông tin tác giả trong lịch sử đã xuất bản.
- Phân công cho `ogneyu` và `mintruccute` dựa trên khối lượng thực tế. Chỉ ghi tác giả hoặc đồng tác giả khi phần đóng góp cụ thể được xác nhận. Xác minh bằng `git var GIT_AUTHOR_IDENT` trước khi commit và kiểm tra GitHub sau khi push.
- Mỗi phần hoàn thành phải qua kiểm thử phù hợp, commit bằng Conventional Commits, push nhánh và xác minh SHA. Tích hợp qua PR và giữ nguyên lịch sử. Không force push.

### Sau mỗi phần công việc

1. Kiểm tra `git status`, `git diff` và nội dung đã stage nếu có.
2. Chạy build và test phù hợp với thay đổi.
3. Sửa lỗi và chạy lại kiểm tra nếu cần.
4. Cập nhật `docs/PROGRESS.md` khi cần.
5. Stage chính xác các file liên quan. Rà soát `git diff --cached`.
6. Commit với message phù hợp.
7. Push lên GitHub.
8. Xác minh nhánh từ xa đã nhận commit.
9. Tiếp tục phần công việc tiếp theo.

### Phân công và ghi nhận đóng góp

- Chia phần việc theo khối lượng thực tế và tiêu chí nghiệm thu. Khi ba thành viên đã chấp nhận lời mời, dùng tỷ lệ tham chiếu 3–4–3 theo từng đợt. Khi thành viên thứ tư chấp nhận, rà soát lại backlog, năng lực và thời gian của cả bốn người để điều chỉnh phân công. Xem lại tại Sprint Review.
- Số commit dùng để đối chiếu lịch sử. Phân bổ công việc dựa trên đóng góp thực tế, gồm triển khai, kiểm thử, tài liệu và review. Mỗi phần việc có người phụ trách và tiêu chí nghiệm thu rõ ràng.
- Trước khi commit, kiểm tra danh tính tác giả Git. Dùng tên và email đã được thành viên xác nhận, có thể dùng địa chỉ GitHub noreply. Khi làm việc thay mặt một thành viên, chỉ dùng danh tính người đó khi có xác nhận quyền thực hiện và tác giả thực tế. Chỉ thêm Co-authored-by khi có đồng tác giả thực sự và đã xác nhận danh tính.
- Không chia nhỏ giả tạo, gán lại tác giả hoặc sửa lịch sử để đạt tỷ lệ. Nếu danh tính chưa rõ, xác nhận với thành viên trước khi ghi công.

### An toàn Git

- Giữ nguyên repository và remote origin hiện tại. Không force push, xóa lịch sử hoặc giả mạo tác giả hay thời gian commit.
- Không push mật khẩu, token, tài liệu gốc, thông tin sinh viên không cần thiết hoặc dữ liệu nhạy cảm.
- Không commit `reference/`, `Microsoft/`, `node_modules/`, `target/` hoặc file bị loại trừ bởi `.gitignore`.
- Nếu push thất bại vì xác thực hoặc quyền truy cập, báo lỗi và hướng dẫn người dùng xử lý.
