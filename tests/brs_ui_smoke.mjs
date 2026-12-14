// Run against a disposable BlueMoon environment. See README for Playwright setup.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.argv[2] || 'http://127.0.0.1:5187';
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });

async function login(page, username, password) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('heading', { name: 'Tổng quan BlueMoon' }).waitFor();
}

async function post(context, path, data) {
  const csrfResponse = await context.request.get('/api/v1/auth/csrf');
  assert.equal(csrfResponse.status(), 200);
  const csrf = await csrfResponse.json();
  const response = await context.request.post('/api/v1' + path, {
    data, headers: { [csrf.headerName]: csrf.token },
  });
  assert.equal(response.status(), 201, await response.text());
  return response.json();
}

async function expectAbsent(page, expression) {
  assert.equal(await page.getByText(expression).count(), 0);
}

try {
  const adminContext = await browser.newContext({ baseURL });
  const admin = await adminContext.newPage();
  await login(admin, process.env.SMOKE_ADMIN_LOGIN, process.env.SMOKE_ADMIN_PASSWORD);
  const suffix = randomUUID().split('-')[0];
  const cashierLogin = 'brs_ui_' + suffix;
  const cashierPassword = 'UI-test-' + suffix;
  await post(adminContext, '/accounts', {
    login: cashierLogin, initialPassword: cashierPassword, displayName: 'Thủ quỹ kiểm thử giao diện',
  });

  for (const [url, heading] of [
    ['/can-ho', 'Căn hộ'], ['/nhan-khau', 'Nhân khẩu'], ['/danh-muc-phi', 'Danh mục phí'],
    ['/ky-thu', 'Kỳ thu'], ['/khoan-phai-thu', 'Khoản phải thu'], ['/giao-dich', 'Giao dịch thu'],
    ['/dong-gop', 'Đóng góp'], ['/bao-cao', 'Báo cáo'], ['/tai-khoan', 'Tài khoản thủ quỹ'],
  ]) {
    await admin.goto(url);
    await admin.getByRole('heading', { name: heading, exact: true }).waitFor();
    await expectAbsent(admin, /Đang sửa chữa|Mở lại kỳ|Mở lại quỹ|Sửa giao dịch|Hủy giao dịch|Thu nhiều khoản/);
    if (url === '/khoan-phai-thu') {
      for (const name of ['Căn', 'Chủ hộ', 'Tháng', 'Loại phí', 'Phải thu', 'Đã thu', 'Còn lại', 'Trạng thái']) {
        await admin.getByRole('columnheader', { name, exact: true }).waitFor();
      }
      assert.equal(await admin.getByRole('button', { name: /^Thu tiền$/ }).count(), 0);
    }
    if (url === '/can-ho') {
      await admin.getByRole('button', { name: 'Sửa', exact: true }).first().click();
      const statusOptions = admin.getByLabel('Trạng thái căn hộ').locator('option:not([value=""])');
      assert.deepEqual(await statusOptions.allTextContents(), ['Đang ở', 'Còn trống']);
    }
    if (url === '/ky-thu') {
      await admin.getByRole('row', { name: /Đã chốt/ }).first().getByRole('button', { name: 'Xem khoản thu' }).click();
      await admin.getByRole('heading', { name: /^Khoản thu tháng/ }).waitFor();
      await expectAbsent(admin, /Mở lại kỳ|Phát sinh khoản còn thiếu/);
    }
  }

  const cashierContext = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
  await cashierContext.addInitScript(() => {
    window.addEventListener('load', () => {
      window.print = () => { document.documentElement.dataset.printInvoked = 'yes'; };
    });
  });
  const cashier = await cashierContext.newPage();
  await login(cashier, cashierLogin, cashierPassword);
  await cashier.goto('/danh-muc-phi');
  await cashier.getByRole('alert').filter({ hasText: 'Bạn không có quyền truy cập' }).waitFor();
  await cashier.goto('/khoan-phai-thu');
  await cashier.getByRole('button', { name: 'Thu tiền', exact: true }).first().click();
  await cashier.getByLabel('Số tiền thực nhận').waitFor();
  await expectAbsent(cashier, /Thu nhiều khoản/);

  const unit = Number.parseInt(suffix.slice(0, 4), 16);
  const apartmentCode = 'A-' + (1 + unit % 30) + String(1 + Math.floor(unit / 30) % 99).padStart(2, '0');
  const apartment = await post(adminContext, '/apartments', { code: apartmentCode, areaM2: '82' });
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const campaign = await post(adminContext, '/campaigns', {
    title: 'Quỹ in phiếu ' + suffix, purpose: 'Kiểm thử', target: '100000', endOn: today,
  });
  await cashier.goto('/dong-gop');
  await cashier.getByRole('row', { name: new RegExp(campaign.title) }).getByRole('button', { name: 'Ghi tiền góp' }).click();
  await cashier.getByLabel('Mã căn hộ').fill(apartment.code);
  await cashier.getByRole('button', { name: 'Tìm căn' }).click();
  await cashier.getByLabel('Người nộp').fill('Người nộp kiểm thử');
  await cashier.getByLabel('Số tiền thực nhận').fill('84000');
  await cashier.getByLabel('Phương thức').selectOption('TRANSFER');
  await cashier.getByRole('button', { name: 'Xem lại' }).click();
  await cashier.getByRole('heading', { name: 'Xác nhận đã thực nhận' }).waitFor();
  const submit = cashier.waitForResponse((response) => response.url().endsWith('/api/v1/payments')
    && response.request().method() === 'POST');
  await cashier.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  const paymentResponse = await submit;
  assert.equal(paymentResponse.status(), 201, await paymentResponse.text());
  const payment = await paymentResponse.json();
  await cashier.getByRole('link', { name: 'In phiếu đóng góp' }).click();
  const receipt = cashier.getByRole('article');
  await receipt.getByRole('heading', { name: 'Phiếu thu đóng góp' }).waitFor();
  await receipt.getByText(payment.shortCode).waitFor();
  await receipt.getByText(/84\.000/).waitFor();
  await receipt.getByRole('button', { name: 'In phiếu' }).click();
  await cashier.locator('html[data-print-invoked="yes"]').waitFor();
  await cashier.reload();
  await receipt.getByText(payment.shortCode).waitFor();
  await cashier.goto('/giao-dich?transaction=' + payment.id);
  await cashier.getByRole('button', { name: 'Xem và in phiếu' }).click();
  await receipt.getByRole('button', { name: 'In phiếu' }).click();
  await cashier.locator('html[data-print-invoked="yes"]').waitFor();
  const history = await cashierContext.request.get('/api/v1/campaigns/' + campaign.id + '/payments');
  assert.equal((await history.json()).total, 1);
  await cashier.emulateMedia({ media: 'print' });
  assert.equal(await receipt.getByText(payment.shortCode, { exact: true }).isVisible(), true);
  assert.equal(await cashier.locator('.workspace-header').isVisible(), false);
  const pdf = await cashier.pdf({ preferCSSPageSize: true });
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1);
  if (process.env.SMOKE_RECEIPT_PDF) await cashier.pdf({ path: process.env.SMOKE_RECEIPT_PDF, preferCSSPageSize: true });
  await admin.goto('/dong-gop');
  const campaignRow = admin.getByRole('row', { name: new RegExp(campaign.title) });
  admin.once('dialog', (dialog) => dialog.accept());
  await campaignRow.getByRole('button', { name: 'Đóng quỹ' }).click();
  await campaignRow.getByText('Đã đóng', { exact: true }).waitFor();
  await expectAbsent(admin, /Mở lại quỹ/);
  console.log('T01/T17/T27/T36/T37 UI passed: role routes, read-only dues, receipt print/PDF, reload and banned actions.');
} finally {
  await browser.close();
}
