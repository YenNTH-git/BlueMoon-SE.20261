# Bàn giao Sprint 2

Tài liệu này lưu lại phương án bàn giao trước khi hợp nhất Sprint 2–3. Hướng dẫn hiện hành để phát triển tiếp nằm ở README và TEAM_ASSIGNMENT.

| Người nhận | Cây làm việc tại máy hiện tại | Phần cần review |
| --- | --- | --- |
| `ogneyu` | `.local/sprint2-billing-handoff` trên `sprint2/billing-periods` | Danh sách phí bắt buộc chỉ nhận khoản có bản ghi thu theo charge ID và bỏ giao dịch đã đảo. Kiểm tra số dư, cột trên kỳ đã chốt và giữ bản in theo số tiền gốc. Giữ sửa đổi khóa chọn kỳ đang chạy từ lượt trước. |
| `mintruccute` | Workspace gốc trên `sprint2/campaigns` | Tra mã căn theo quyền thủ quỹ, ghi tiền đúng đợt và hộ, mã thao tác, dữ liệu không hợp lệ, đóng đợt và nhật ký. Rà soát `tests/sprint2_closeout_smoke.py`, quyền và UX khi phản hồi chưa rõ. |

1. Chạy `git status --short --untracked-files=all` và `git diff` trong đúng worktree. File mới xuất hiện ở mục untracked, cần bàn giao riêng cùng diff các file đã theo dõi. Giữ thư mục `.local` và mật khẩu ngoài bản bàn giao.
2. Dùng MySQL thử nghiệm mới, tài khoản quản trị giả lập và Vite proxy cùng origin. Xây bản tích hợp hai nhánh cùng các thay đổi local trước khi chạy `tests/sprint2_billing_smoke.py`, `tests/sprint2_campaigns_residency_smoke.py`, `tests/sprint2_closeout_smoke.py`, rồi `tests/sprint1_smoke.py`. Các script nhận URL frontend như hướng dẫn README. Bộ kiểm thử biểu phí tạo dữ liệu cố định, chạy đầu tiên trên schema sạch.
3. Mỗi thành viên dùng danh tính đã liên kết với GitHub trong bản sao riêng và xác nhận với nhóm phần việc mình thật sự thực hiện. Chỉ stage và commit phần đóng góp của mình, rồi cập nhật PR tương ứng. Trao đổi cách ghi công cho phần trợ lý chuẩn bị nếu chưa xác nhận được tác giả.
