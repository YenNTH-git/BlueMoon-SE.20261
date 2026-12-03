import {
  LayoutDashboard, Building2, UsersRound, ReceiptText, CalendarDays,
  HandCoins, HeartHandshake, ChartNoAxesColumnIncreasing, ShieldCheck,
} from 'lucide-react';

export const overview = { path: '/', label: 'Tổng quan', icon: LayoutDashboard };
export const groups = [
  { title: 'QUẢN LÝ CƯ TRÚ', modules: [
    { path: '/can-ho', ready: true, label: 'Căn hộ', icon: Building2, sprint: 1, detail: 'Hồ sơ căn hộ, diện tích và hộ gia đình.' },
    { path: '/nhan-khau', ready: true, adminOnly: true, label: 'Nhân khẩu', icon: UsersRound, sprint: 1, detail: 'Hồ sơ nhân khẩu và lịch sử biến động cư trú.' },
  ] },
  { title: 'THU PHÍ & ĐÓNG GÓP', modules: [
    { path: '/danh-muc-phi', ready: true, adminOnly: true, label: 'Danh mục phí', icon: ReceiptText, sprint: 1, detail: 'Danh mục khoản thu và đơn giá theo diện tích.' },
    { path: '/ky-thu', ready: true, adminOnly: true, label: 'Kỳ thu', icon: CalendarDays, sprint: 2, detail: 'Lập, xem trước và chốt kỳ thu theo tháng.' },
    { path: '/giao-dich', ready: true, label: 'Giao dịch thu', icon: HandCoins, sprint: 3, detail: 'Tra cứu khoản phải thu và ghi nhận thanh toán.' },
    { path: '/dong-gop', ready: true, label: 'Đóng góp', icon: HeartHandshake, sprint: 2, detail: 'Theo dõi các đợt đóng góp tự nguyện.' },
    { path: '/bao-cao', label: 'Báo cáo', icon: ChartNoAxesColumnIncreasing, sprint: 4, detail: 'Thống kê phí bắt buộc và đóng góp theo đợt.' },
  ] },
  { title: 'HỆ THỐNG', modules: [
    { path: '/tai-khoan', ready: true, label: 'Tài khoản', icon: ShieldCheck, sprint: 1, detail: 'Cấp tài khoản và quản lý quyền cho nhân sự.' },
  ] },
];

export const modules = groups.flatMap(({ modules }) => modules);
