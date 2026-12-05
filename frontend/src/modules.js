import {
  LayoutDashboard, Building2, UsersRound, ReceiptText, CalendarDays,
  HandCoins, HeartHandshake, ChartNoAxesColumnIncreasing, ShieldCheck, ListChecks,
} from 'lucide-react';

export const overview = { path: '/', label: 'Tổng quan', icon: LayoutDashboard };
export const groups = [
  { title: 'QUẢN LÝ CƯ TRÚ', modules: [
    { path: '/can-ho', ready: true, label: 'Căn hộ', icon: Building2, sprint: 1, detail: 'Hồ sơ căn hộ, diện tích và hộ gia đình.' },
    { path: '/nhan-khau', ready: true, adminOnly: true, label: 'Nhân khẩu', icon: UsersRound, sprint: 1, detail: 'Hồ sơ và xác minh nhân khẩu.' },
  ] },
  { title: 'THU PHÍ & ĐÓNG GÓP', modules: [
    { path: '/danh-muc-phi', ready: true, adminOnly: true, label: 'Danh mục phí', icon: ReceiptText, sprint: 1, detail: 'Danh mục khoản thu và đơn giá theo diện tích.' },
    { path: '/ky-thu', ready: true, adminOnly: true, label: 'Kỳ thu', icon: CalendarDays, sprint: 2, detail: 'Lập, xem trước và chốt kỳ thu theo tháng.' },
    { path: '/khoan-phai-thu', ready: true, label: 'Khoản phải thu', icon: ListChecks, detail: 'Tra cứu khoản phải thu, số đã thu và dư nợ.' },
    { path: '/giao-dich', ready: true, label: 'Giao dịch thu', icon: HandCoins, detail: 'Tra cứu lịch sử thu phí và đóng góp.' },
    { path: '/dong-gop', ready: true, label: 'Đóng góp', icon: HeartHandshake, sprint: 2, detail: 'Theo dõi các đợt đóng góp tự nguyện.' },
    { path: '/bao-cao', ready: true, adminOnly: true, label: 'Báo cáo', icon: ChartNoAxesColumnIncreasing, detail: 'Thống kê phí, quyên góp và cư trú.' },
  ] },
  { title: 'HỆ THỐNG', modules: [
    { path: '/tai-khoan', ready: true, label: 'Tài khoản', icon: ShieldCheck, sprint: 1, detail: 'Xem thông tin và đổi mật khẩu.' },
  ] },
];

export const modules = groups.flatMap(({ modules }) => modules);
