import {
  LayoutDashboard, Building2, UsersRound, ReceiptText, CalendarDays,
  HandCoins, HeartHandshake, ChartNoAxesColumnIncreasing, ShieldCheck, ListChecks, UserRound, KeyRound, Car, MessageSquare,
} from 'lucide-react';

export const overview = { path: '/', label: 'Tổng quan', icon: LayoutDashboard };
export const adminPortalModules = [
  { path: '/tai-khoan-chu-ho', label: 'Tài khoản chủ hộ', icon: ShieldCheck },
  { path: '/quan-ly-phan-anh', label: 'Phản ánh', icon: MessageSquare },
];

export const residentGroups = [
  { title: 'CƯ TRÚ', modules: [
    { path: '/can-ho', label: 'Căn hộ', icon: Building2 },
    { path: '/ho-gia-dinh', label: 'Hộ gia đình', icon: UsersRound },
  ] },
  { title: 'THU PHÍ & ĐÓNG GÓP', modules: [
    { path: '/khoan-phai-dong', label: 'Khoản phải đóng', icon: ListChecks },
    { path: '/giao-dich', label: 'Giao dịch', icon: HandCoins },
    { path: '/dong-gop', label: 'Đóng góp', icon: HeartHandshake },
  ] },
  { title: 'HỆ THỐNG', modules: [
    { path: '/phan-anh', label: 'Phản ánh', icon: MessageSquare },
    { path: '/ho-so', label: 'Tài khoản cá nhân', icon: UserRound },
  ] },
];
const billingTitle = 'THU PHÍ & ĐÓNG GÓP';
const systemTitle = 'HỆ THỐNG';
const groups = [
  { title: 'QUẢN LÝ CƯ TRÚ', modules: [
    { path: '/can-ho', ready: true, label: 'Căn hộ', cashierNavLabel: 'Tra cứu căn hộ', icon: Building2, sprint: 1, detail: 'Hồ sơ căn hộ, diện tích và hộ gia đình.' },
    { path: '/nhan-khau', ready: true, adminOnly: true, label: 'Nhân khẩu', navLabel: 'Hộ gia đình và nhân khẩu', icon: UsersRound, sprint: 1, detail: 'Hồ sơ và xác minh nhân khẩu.' },
    { path: '/dang-ky-xe', ready: true, adminOnly: true, label: 'Đăng ký xe', icon: Car, detail: 'Đăng ký ô tô và xe máy theo chủ hộ.' },
  ] },
  { title: billingTitle, modules: [
    { path: '/danh-muc-phi', ready: true, adminOnly: true, label: 'Danh mục phí', navLabel: 'Danh mục và biểu phí', icon: ReceiptText, sprint: 1, detail: 'Danh mục khoản thu và đơn giá theo diện tích.' },
    { path: '/ky-thu', ready: true, adminOnly: true, label: 'Kỳ thu', icon: CalendarDays, sprint: 2, detail: 'Lập, xem trước và chốt kỳ thu theo tháng.' },
    { path: '/khoan-phai-thu', ready: true, label: 'Khoản phải thu', icon: ListChecks, detail: 'Tra cứu khoản phải thu, số đã thu và dư nợ.' },
    { path: '/giao-dich', ready: true, label: 'Giao dịch thu', navLabel: 'Giao dịch', cashierNavLabel: 'Giao dịch và phiếu thu', icon: HandCoins, detail: 'Tra cứu lịch sử thu phí và đóng góp.' },
    { path: '/dong-gop', ready: true, label: 'Đóng góp', cashierNavLabel: 'Thu đóng góp', icon: HeartHandshake, sprint: 2, detail: 'Theo dõi các đợt đóng góp tự nguyện.' },
    { path: '/bao-cao', ready: true, adminOnly: true, label: 'Báo cáo', icon: ChartNoAxesColumnIncreasing, detail: 'Thống kê phí, quyên góp và cư trú.' },
  ] },
  { title: systemTitle, modules: [
    { path: '/ho-so', ready: true, label: 'Hồ sơ cá nhân', navLabel: 'Tài khoản cá nhân', icon: UserRound, detail: 'Xem và cập nhật thông tin cá nhân.' },
    { path: '/doi-mat-khau', ready: true, label: 'Đổi mật khẩu', icon: KeyRound, detail: 'Thay đổi mật khẩu đăng nhập.' },
    { path: '/tai-khoan', ready: true, adminOnly: true, label: 'Tài khoản thủ quỹ', navLabel: 'Quản lý thủ quỹ', icon: ShieldCheck, detail: 'Cấp và quản lý tài khoản thủ quỹ.' },
  ] },
];

export const modules = groups.flatMap(({ modules }) => modules);

const cashierGroups = [
  { title: billingTitle, paths: ['/can-ho', '/khoan-phai-thu', '/dong-gop', '/giao-dich'] },
  { title: systemTitle, paths: ['/ho-so'] },
];

export function navigationGroups(isAdmin) {
  if (isAdmin) return groups.map(({ title, modules }) => ({
    title,
    modules: modules.filter(({ path }) => path !== '/doi-mat-khau'),
  }));
  return cashierGroups.map(({ title, paths }) => ({
    title,
    modules: paths.map((path) => modules.find((item) => item.path === path)),
  }));
}
