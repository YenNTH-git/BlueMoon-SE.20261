# Phân công Sprint 2

| Thành viên | Nhánh và phạm vi | Các phần việc để review |
| --- | --- | --- |
| `ogneyu` | `sprint2/billing-periods`, US11, US13, US14 và phần quyền biểu phí của US24 | API đơn giá, tính phí theo diện tích, nháp và revision, chốt và snapshot, UI, kiểm thử tình huống tháng kế tiếp |
| `mintruccute` | `sprint2/campaigns`, thiết lập đợt góp của US12 và kiểm thử | Tạo/đóng đợt, kiểm tra loại phí tự nguyện, màn hình, kiểm tra quyền và tách phí bắt buộc |
| `YenNTH-git` | Review và kiểm thử tích hợp hai nhánh, hỗ trợ US07 và TS04 | Kiểm tra tương thích, lỗi chung và bằng chứng nghiệm thu |

US20 ở Sprint 3. Sprint 2 xem khoản phải thu trong từng kỳ cho US13 và US14. Ghi thu tự nguyện của US12-AC01 và kiểm thử cùng sổ thu thực hiện ở Sprint 3 theo Backlog. US07 thuộc Sprint 2 và do YenNTH-git hỗ trợ tích hợp. US14 là Should. Mốc 5–7 commit chỉ là ước lượng nếu có từng phần bàn giao thực tế.

## Quy trình cho ogneyu và mintruccute

1. Cập nhật ref với `git fetch origin`. Chuyển sang nhánh được phân công bằng `git switch --track origin/sprint2/billing-periods` hoặc `git switch --track origin/sprint2/campaigns` khi nhánh chưa có ở máy. Dùng `git switch <nhánh>` nếu đã có local.
2. Dùng `git config --local user.name "<tên của bạn>"` và `git config --local user.email "<email liên kết với GitHub>"` trong bản sao của mình. Email noreply lấy từ cài đặt GitHub. Kiểm tra `git var GIT_AUTHOR_IDENT` trước khi commit. Chỉ ghi đồng tác giả khi họ thực sự tham gia.
3. Chọn một phần việc, đối chiếu AC, chạy build và test. Kiểm tra diff rồi stage đúng file và commit bằng Conventional Commits. Dùng `git show -s --format=fuller HEAD` để rà soát tác giả.
4. Push bằng `git push origin HEAD`. Dùng `git rev-parse HEAD` và `git ls-remote origin refs/heads/<nhánh>` để kiểm tra SHA.
5. Cập nhật PR đang mở. PR hướng về `main`, có bằng chứng kiểm thử và người review. Giữ các commit khi merge để bảo toàn tác giả. Nếu hai nhánh cùng sửa chỗ đăng ký route hoặc quyền, tích hợp nhánh đã merge bằng `git merge origin/main` trên nhánh còn lại và chạy lại test. Tránh force push hoặc sửa 13 commit Sprint 1.

Người phụ trách review chưa được ghi là tác giả của phần việc do người khác thực hiện. Khi thành viên thứ tư chấp nhận lời mời, rà soát các đầu việc còn mở trước khi điều chỉnh.
