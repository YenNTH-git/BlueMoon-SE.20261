import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SMART_PREVIEW_URL || 'http://127.0.0.1:15208';
const out = process.env.SMART_PREVIEW_OUT || '.local/smart-ui-preview/ui-s2';
const stage = Number(process.env.SMART_CHECKPOINT || 2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
const networkApis = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('request', (request) => {
  if (new URL(request.url()).pathname.startsWith('/api/')) networkApis.push(request.url());
});
const shot = (name) => page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
const heading = (name) => page.getByRole('heading', { name, exact: true }).waitFor();
const button = (name) => page.getByRole('button', { name, exact: true });
const link = (name) => page.getByRole('link', { name, exact: true });
const fill = (label, value) => page.getByLabel(label, { exact: true }).fill(value);
async function login(username, secret) {
  await page.goto(base + '/dang-nhap');
  await heading('Đăng nhập');
  await fill('Tên đăng nhập', username);
  await fill('Mật khẩu', secret);
  await button('Đăng nhập').click();
  await heading('Tổng quan BlueMoon');
}

try {
  await page.goto(base);
  await heading('Đăng nhập');
  await page.getByText('Smart UI Preview', { exact: false }).waitFor();
  await link('Đăng ký thủ quỹ').click();
  await heading('Đăng ký thủ quỹ');
  await fill('Họ và tên', 'Thủ quỹ Kiểm thử');
  await fill('Tên đăng nhập mong muốn', 'smart-test');
  await fill('Số điện thoại', '0900000123');
  await fill('Email', 'smart-test@example.test');
  await page.getByLabel('Tòa nhà mong muốn phụ trách').selectOption('A');
  await fill('Ghi chú', 'Dữ liệu Playwright');
  await shot('registration-desktop');
  await button('Gửi yêu cầu').click();
  await page.getByRole('status').getByText('Yêu cầu đăng ký đã được gửi', { exact: false }).waitFor();
  const token = await page.getByRole('status').locator('code').innerText();
  await link('Tra cứu trạng thái').click();
  await button('Kiểm tra trạng thái').click();
  await page.getByRole('status').getByText('Chờ duyệt').waitFor();
  await shot('pending-desktop');
  await fill('Mã tra cứu', 'invalid');
  await button('Kiểm tra trạng thái').click();
  await page.getByRole('alert').getByText('Không tìm thấy yêu cầu', { exact: false }).waitFor();
  await fill('Mã tra cứu', token);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('lookup-mobile');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (stage >= 3) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base + '/dang-nhap');
    await page.getByText('Tài khoản mẫu trong trình duyệt này').click();
    const credentials = await page.locator('dd').filter({ hasText: 'smart-admin' }).locator('code').allTextContents();
    await login(...credentials);
    await link('Quản lý thủ quỹ').click();
    await heading('Quản lý thủ quỹ');
    await button('Chờ duyệt').click();
    await button('Chi tiết smart-test').click();
    await button('Phê duyệt').click();
    assert.equal(await button('Xác nhận phê duyệt').isDisabled(), true);
    await page.getByLabel('Tòa A', { exact: true }).check();
    await shot('approval-desktop');
    await button('Xác nhận phê duyệt').click();
    await page.getByText('Không có thủ quỹ hoặc yêu cầu phù hợp.').waitFor();
    await button('Hoạt động').click();
    await button('Chi tiết smart-test').waitFor();
    await button('Đăng xuất').click();
    await heading('Đăng nhập');
    await link('Tra cứu yêu cầu').click();
    await fill('Mã tra cứu', token);
    await button('Kiểm tra trạng thái').click();
    await page.getByRole('status').getByText('Đã phê duyệt').waitFor();
    const issued = await page.getByRole('status').locator('code').allTextContents();
    await login(...issued);
    console.log('PASS UI-S3 approval requires assignment; account activates and logs in');
    if (stage >= 4) {
      await link('Tra cứu căn hộ').click();
      await heading('Căn hộ');
      await page.getByText('A-0101', { exact: true }).waitFor();
      assert.equal(await page.getByText('B-0301', { exact: true }).count(), 0);
      await page.getByRole('row').filter({ hasText: 'A-0101' }).getByRole('link', { name: 'Hồ sơ căn hộ' }).click();
      await heading('Hồ sơ căn A-0101');
      assert.equal(await button('Hộ gia đình và nhân khẩu').count(), 0);
      await button('Khoản phí và công nợ').click();
      await heading('Khoản phí và công nợ');
      await shot('cashier-apartment');
      await page.goto(base + '/can-ho/103');
      await page.getByRole('alert').getByText('Không tìm thấy căn hộ', { exact: false }).waitFor();
      await button('Đăng xuất').click();
      await heading('Đăng nhập');
      await login(...credentials);
      await page.goto(base + '/can-ho/101?tab=residents');
      await heading('Hộ gia đình và nhân khẩu');
      await page.getByText('Vợ/chồng', { exact: true }).waitFor();
      await page.getByText('Chưa xác định', { exact: true }).waitFor();
      await shot('admin-apartment-members');
      await button('Biến động cư trú').click();
      await heading('Biến động cư trú');
      await page.goto(base + '/can-ho/102?tab=residents');
      await page.getByText('Chưa có dữ liệu nhân khẩu.', { exact: true }).waitFor();
      console.log('PASS UI-S4 apartment profiles, unknown relationship, vacancy and scope boundary');
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(networkApis, []);
  console.log('PASS UI-S2 registration, capability lookup, pending/error, mobile and network isolation');
} finally {
  await browser.close();
}
