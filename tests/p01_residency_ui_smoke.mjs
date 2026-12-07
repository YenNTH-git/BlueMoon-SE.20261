// Run on the disposable P0.1 instance.
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
const baseURL = process.argv[2] || 'http://127.0.0.1:15191';
const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await context.newPage();
page.on('dialog', (dialog) => dialog.accept());
const code = Array.from({ length: 7 }, () => String.fromCharCode(65 + randomInt(26))).join('') + '-1303';
const vnDate = (days) => new Date(Date.now() + (7 + days * 24) * 3600_000).toISOString().slice(0, 10);

try {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(process.env.SMOKE_ADMIN_LOGIN);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(process.env.SMOKE_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('heading', { name: 'Tổng quan BlueMoon' }).waitFor();
  await page.goto('/can-ho');
  await page.getByRole('button', { name: 'Thêm mới' }).click();
  await page.getByLabel(/Mã căn hộ \(ví dụ/).fill(code);
  await page.getByLabel('Diện tích (m²)').fill('82');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await page.getByText('Đã lưu dữ liệu.').waitFor();

  await page.goto('/nhan-khau?apartmentCode=' + code);
  await page.getByRole('button', { name: 'Thêm mới' }).click();
  await page.locator('form.management-form select[name=apartmentCode]').selectOption(code);
  await page.getByLabel('Tên hộ nếu là hộ mới').fill('Hộ thử trên trình duyệt');
  await page.getByLabel('Ngày bắt đầu nếu là hộ mới').fill(vnDate(-5));
  await page.getByLabel('Họ và tên', { exact: true }).fill('Nhân khẩu thử trình duyệt');
  await page.getByLabel('Điện thoại', { exact: true }).fill('0909990081');
  await page.locator('form.management-form select[name=residencyType]').selectOption('PERMANENT');
  await page.locator('form.management-form select[name=role]').selectOption('MEMBER');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await page.getByText('Đã lưu dữ liệu.').waitFor();
  const row = page.getByRole('row').filter({ hasText: 'Nhân khẩu thử trình duyệt' });
  await row.getByRole('button', { name: 'Sửa', exact: true }).click();
  await page.getByLabel('Họ và tên', { exact: true }).fill('Nhân khẩu đã sửa trình duyệt');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();

  await page.getByRole('row').filter({ hasText: 'Nhân khẩu đã sửa trình duyệt' }).getByRole('button', { name: 'Biến động' }).click();
  const timeline = page.getByRole('region', { name: 'Lịch sử cư trú' });
  await timeline.getByLabel('Ngày bắt đầu').fill(vnDate(-4));
  await timeline.getByRole('button', { name: 'Lưu biến động' }).click();
  await timeline.getByText('Đã ghi nhận biến động cư trú.').waitFor();
  await timeline.getByLabel('Loại biến động').selectOption('TEMP_ABSENCE');
  await timeline.getByLabel('Ngày bắt đầu').fill(vnDate(-2));
  await timeline.getByLabel('Ngày kết thúc').fill(vnDate(-3));
  await timeline.getByRole('button', { name: 'Lưu biến động' }).click();
  await timeline.getByRole('alert').getByText(/ngày kết thúc hợp lệ/).waitFor();
  await timeline.getByLabel('Ngày kết thúc').fill(vnDate(-1));
  await timeline.getByRole('button', { name: 'Lưu biến động' }).click();
  await timeline.getByRole('row').filter({ hasText: 'Tạm vắng' }).waitFor();
  await timeline.getByRole('button', { name: 'Đóng lịch sử' }).click();

  await page.getByRole('button', { name: 'Hộ gia đình', exact: true }).click();
  await page.getByRole('row').filter({ hasText: 'Hộ thử trên trình duyệt' }).getByRole('button', { name: 'Thành viên' }).click();
  await page.getByRole('button', { name: 'Đặt làm chủ hộ' }).click();
  await page.getByText('Chủ hộ hiện hành: Nhân khẩu đã sửa trình duyệt').waitFor();

  await page.getByRole('button', { name: 'Nhân khẩu', exact: true }).click();
  await page.getByRole('button', { name: 'Biến động', exact: true }).click();
  await timeline.getByLabel('Loại biến động').selectOption('DEPARTURE');
  await timeline.getByLabel('Ngày bắt đầu').fill(vnDate(0));
  await timeline.getByRole('button', { name: 'Lưu biến động' }).click();
  await timeline.getByText('Hộ đã kết thúc. Bạn vẫn có thể xem lịch sử.').waitFor();
  await timeline.getByRole('row').filter({ hasText: 'Chuyển đi' }).waitFor();
  await timeline.getByRole('button', { name: 'Đóng lịch sử' }).click();
  const exportPanel = page.getByRole('region', { name: 'Xuất danh sách cư trú' });
  const [download] = await Promise.all([
    page.waitForEvent('download'), exportPanel.getByRole('button', { name: 'Tải CSV' }).click(),
  ]);
  assert.equal(download.suggestedFilename(), 'bluemoon-cu-tru.csv');
  console.log('P0.1 Edge mobile: housing, profile editing, date validation, timeline, head assignment, departure and CSV passed');
} finally {
  await browser.close();
}
