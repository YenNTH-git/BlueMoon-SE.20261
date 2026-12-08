import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.SMART_PREVIEW_URL || 'http://127.0.0.1:15208';
const out = process.env.SMART_PREVIEW_OUT || '.local/smart-ui-preview/ui-s2';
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
  assert.deepEqual(errors, []);
  assert.deepEqual(networkApis, []);
  console.log('PASS UI-S2 registration, capability lookup, pending/error, mobile and network isolation');
} finally {
  await browser.close();
}
