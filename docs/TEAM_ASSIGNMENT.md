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

## Phân công Sprint 3

| Thành viên | Nhánh và worktree | Phạm vi review, hoàn thiện |
| --- | --- | --- |
| Ngo Uyen (`ogneyu`) | `sprint3/mandatory-collections`, `.local/sprint3-collections` | US15, US17, US19. Ghi thu, kiểm tra số dư, khóa đồng thời, mã thao tác và validation. Bàn giao chỉ gồm backend và smoke test của nhóm này. |
| Nguyen Truc (`mintruccute`) | `sprint3/collections-ops`, `.local/sprint3-operations` | US20, TS03. Giao diện lọc, tổng theo bộ lọc, giao dịch, lịch sử, backup/restore và hồi quy US12. |

Bản tích hợp ghép hai nhánh Sprint 2 cùng thay đổi bàn giao chưa commit và phần Sprint 3 ở hai nhóm trên. Worktree nguồn giữ nguyên. Kế hoạch 6–8 commit mỗi nhóm là dự kiến theo khối lượng đóng góp. Tên và email đã được đối chiếu với GitHub. Chỉ ghi tác giả cho phần đóng góp thực tế đã được xác nhận.

## Bàn giao sau Sprint 3

- `ogneyu` phụ trách review nghiệp vụ thu phí và số dư, rồi chọn các phần Sprint 4 liên quan đến chứng từ, điều chỉnh thu và báo cáo phí.
- `mintruccute` phụ trách review trải nghiệm thu, chạy hồi quy và đối chiếu quy trình backup/restore. Có thể nhận báo cáo đợt góp, hồ sơ hoặc kiểm thử Sprint 4 sau khi nhóm chốt ưu tiên.
- `YenNTH-git` chịu trách nhiệm tích hợp bản phát hành Sprint 1–3. Người nhận review và phân công không tự động trở thành tác giả của mã đã triển khai. Các hiệp tác viên clone hoặc cập nhật `main`, tạo nhánh riêng và commit phần mình thực hiện.
- Sprint 4 chưa bắt đầu. Các đầu việc gốc gồm US04, US08–09, US16, US18, US21–23, TS02 và TS05–07. Cần thêm nghiệm thu giao diện báo cáo cho TS04-AC02, cùng lịch sao lưu và thời hạn khôi phục do nhóm chốt.
