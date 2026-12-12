// Account screens and recovery across password rotation, using disposable BlueMoon data.
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
const baseURL = process.argv[2] || 'http://127.0.0.1:15223';
const adminContext = await browser.newContext({ baseURL });
const cashierContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
const loginName = 'p04_ui_' + randomUUID().slice(0, 8);
const initialPassword = randomUUID();
const replacement = randomUUID();

async function login(page, name, password, checkToggle = false) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(name);
  const input = page.getByLabel('Mật khẩu', { exact: true });
  await input.fill(password);
  if (checkToggle) {
    assert.equal(await input.getAttribute('type'), 'password');
    await page.getByRole('button', { name: 'Hiện mật khẩu', exact: true }).focus();
    await page.keyboard.press('Space');
    assert.equal(await input.getAttribute('type'), 'text');
    await page.keyboard.press('Space');
    assert.equal(await input.getAttribute('type'), 'password');
  }
  await input.press('Enter');
  await page.getByRole('heading', { name: 'Tổng quan BlueMoon' }).waitFor();
}

async function post(path, data) {
  const csrf = await (await adminContext.request.get('/api/v1/auth/csrf')).json();
  const response = await adminContext.request.post('/api/v1' + path, {
    data, headers: { [csrf.headerName]: csrf.token },
  });
  assert.equal(response.status(), 201);
  return response.json();
}

async function fits(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}

try {
  const admin = await adminContext.newPage();
  admin.on('dialog', (dialog) => dialog.accept());
  await login(admin, process.env.SMOKE_ADMIN_LOGIN, process.env.SMOKE_ADMIN_PASSWORD, true);
  await admin.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Quản lý thủ quỹ', exact: true }).click();
  await admin.getByRole('button', { name: 'Thêm mới' }).click();
  await admin.getByLabel('Tên đăng nhập', { exact: true }).fill(loginName);
  await admin.getByLabel('Họ tên hiển thị', { exact: true }).fill('Thủ quỹ giao diện');
  await admin.getByLabel('Mật khẩu ban đầu', { exact: true }).fill(initialPassword);
  await admin.getByRole('button', { name: 'Hiện mật khẩu ban đầu' }).click();
  assert.equal(await admin.getByLabel('Mật khẩu ban đầu', { exact: true }).getAttribute('type'), 'text');
  await admin.getByRole('button', { name: 'Lưu', exact: true }).click();
  await admin.getByText('Đã lưu dữ liệu.').waitFor();
  const row = admin.getByRole('row').filter({ hasText: loginName });
  await row.getByRole('button', { name: 'Chi tiết' }).click();
  await admin.getByText('ID người cấp tài khoản', { exact: true }).waitFor();
  await row.getByRole('button', { name: 'Sửa', exact: true }).click();
  await admin.getByLabel('Họ tên hiển thị').fill('Thủ quỹ đổi tên bởi ADMIN');
  await admin.getByRole('button', { name: 'Lưu', exact: true }).click();
  await row.getByText('Thủ quỹ đổi tên bởi ADMIN').waitFor();

  const cashier = await cashierContext.newPage();
  cashier.on('dialog', (dialog) => dialog.accept());
  await login(cashier, loginName, initialPassword, true);
  await cashier.getByRole('button', { name: 'Mở menu' }).click();
  const nav = cashier.getByRole('navigation', { name: 'Điều hướng chính' });
  assert.equal(await nav.getByRole('link', { name: 'Quản lý thủ quỹ', exact: true }).count(), 0);
  await nav.getByRole('link', { name: 'Tài khoản cá nhân', exact: true }).focus();
  await cashier.keyboard.press('Enter');
  await cashier.getByRole('heading', { name: 'Hồ sơ cá nhân' }).waitFor();
  await cashier.getByText('Hoạt động', { exact: true }).waitFor();
  await cashier.getByRole('button', { name: 'Sửa hồ sơ' }).click();
  await cashier.getByLabel('Họ tên hiển thị', { exact: true }).fill('Thủ quỹ tự đổi tên');
  const contact = cashier.getByLabel('Liên hệ (email hoặc điện thoại)');
  await contact.fill('khong-hop-le');
  await cashier.getByRole('button', { name: 'Lưu hồ sơ' }).click();
  await cashier.getByRole('alert').getByText(/email hoặc số điện thoại hợp lệ/).waitFor();
  await contact.fill('cashier@example.invalid');
  await contact.press('Enter');
  await cashier.getByText('Đã lưu hồ sơ cá nhân.').waitFor();
  await cashier.reload();
  await cashier.getByText('cashier@example.invalid', { exact: true }).waitFor();
  await cashier.getByText('Thủ quỹ tự đổi tên', { exact: true }).last().waitFor();
  await fits(cashier);

  const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()));
  let month;
  for (let offset = 14; offset < 40; offset++) {
    const candidate = (year + offset) + '-10';
    const response = await adminContext.request.get('/api/v1/billing-periods?month=' + candidate);
    if ((await response.json()).total === 0) { month = candidate; break; }
  }
  assert.ok(month);
  const code = Array.from({ length: 7 }, () => String.fromCharCode(65 + randomInt(26))).join('') + '-1203';
  await post('/apartments', { code, areaM2: '82' });
  await post('/residents', { apartmentCode: code, fullName: 'Cư dân thử P0.4',
    phone: '0000000001', role: 'HEAD', residencyType: 'PERMANENT' });
  const fee = await post('/fee-types', { name: 'Phí hồ sơ ' + code, description: 'Kiểm thử', unit: 'căn',
    calculationType: 'FLAT', unitPrice: '100000', effectiveMonth: month });
  await post('/billing-periods', { month });
  const filter = new URLSearchParams({ apartmentCode: code, month, feeTypeId: fee.id });
  const due = (await (await adminContext.request.get('/api/v1/charges?' + filter)).json()).items[0];
  await cashier.goto('/khoan-phai-thu?' + filter);
  await cashier.getByRole('button', { name: 'Thu tiền', exact: true }).click();
  await cashier.getByLabel('Người nộp').fill('Người nộp mẫu');
  await cashier.getByLabel('Số tiền thực nhận').fill('20000');
  await cashier.getByRole('button', { name: 'Xem lại' }).click();
  let saved;
  await cashier.route('**/api/v1/charges/' + due.id + '/payments', async (route) => {
    const response = await route.fetch();
    assert.equal(response.status(), 201);
    saved = await response.json();
    await route.abort('connectionreset');
  }, { times: 1 });
  await cashier.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  const panel = cashier.getByRole('region', { name: 'Phục hồi giao dịch' });
  await panel.getByText(/Chưa xác định máy chủ đã ghi tiền/).waitFor();

  await cashier.goto('/doi-mat-khau');
  await cashier.getByText(/Bạn có mã ghi thu đang chờ/).waitFor();
  await cashier.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(initialPassword);
  await cashier.getByLabel('Mật khẩu mới', { exact: true }).fill(replacement);
  await cashier.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill('mismatch');
  await cashier.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await cashier.getByRole('alert').getByText(/chưa khớp/).waitFor();
  await cashier.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill(replacement);
  await fits(cashier);
  await cashier.getByRole('button', { name: 'Đổi mật khẩu', exact: true }).click();
  await cashier.waitForURL('**/dang-nhap');
  await login(cashier, loginName, replacement);
  await panel.getByRole('button', { name: 'Kiểm tra giao dịch' }).click();
  await panel.getByText(new RegExp(saved.shortCode)).waitFor();
  await panel.getByRole('link', { name: 'Xem phiếu thu' }).click();
  await cashier.getByRole('article').getByText(saved.shortCode).waitFor();
  assert.equal((await (await cashierContext.request.get('/api/v1/charges/' + due.id + '/payments')).json()).total, 1);

  await row.getByRole('button', { name: 'Khóa', exact: true }).click();
  await row.getByText('Đã khóa', { exact: true }).waitFor();
  await cashier.reload();
  await cashier.waitForURL('**/dang-nhap');
  await row.getByRole('button', { name: 'Mở khóa' }).click();
  await row.getByText('Hoạt động', { exact: true }).waitFor();
  console.log('P0.4 Edge passed: keyboard and mobile profile, admin cashier management, password visibility/rotation, pending payment and lock');
} finally {
  await browser.close();
}
