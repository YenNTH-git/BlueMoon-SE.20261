// Run after tests/p02_billing_smoke.py on the same disposable demo schema.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
const baseURL = process.argv[2] || 'http://127.0.0.1:15203';
const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())) + 2;
const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, acceptDownloads: true });
const page = await context.newPage();
await page.addInitScript(() => {
  window.print = () => { document.body.dataset.printed = 'yes'; };
});

try {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(process.env.SMOKE_ADMIN_LOGIN);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(process.env.SMOKE_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('heading', { name: 'Tổng quan BlueMoon' }).waitFor();

  await page.goto('/danh-muc-phi');
  await page.getByLabel('Tên hoặc mã loại phí').fill('Phí quản lý chung cư');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  await page.getByRole('row').filter({ hasText: 'Phí quản lý chung cư' }).getByRole('button', { name: 'Đơn giá' }).click();
  await page.getByRole('heading', { name: 'Ba phiên bản gần nhất' }).waitFor();
  await page.getByRole('row').filter({ hasText: String(year) + '-03' }).waitFor();

  await page.goto('/ky-thu');
  await page.locator('input[name=month]').fill(year + '-03');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  const draft = page.getByRole('row').filter({ hasText: year + '-03' });
  await draft.getByRole('button', { name: 'Xem khoản thu' }).click();
  await page.getByRole('button', { name: 'Thông báo theo hộ' }).click();
  await page.getByRole('row').filter({ hasText: 'DEMO-1303' }).getByRole('button', { name: 'Xem thông báo' }).click();
  const notice = page.getByRole('article', { name: 'Bản thông báo thu theo hộ' });
  await notice.getByText(/Bản xem trước/).waitFor();
  assert.equal(await notice.getByRole('button', { name: 'In thông báo' }).count(), 0);
  assert.equal(await page.getByRole('link', { name: /Xuất toàn bộ danh sách/ }).count(), 0);

  await page.goto('/ky-thu');
  await page.locator('input[name=month]').fill(year + '-02');
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click();
  const closed = page.getByRole('row').filter({ hasText: year + '-02' });
  await closed.getByRole('button', { name: 'Xem khoản thu' }).click();
  await page.getByRole('button', { name: /^Bỏ qua/ }).click();
  await page.getByText('Căn trống.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Thông báo theo hộ' }).click();
  const [csv] = await Promise.all([
    page.waitForEvent('download'), page.getByRole('link', { name: /Xuất toàn bộ danh sách/ }).click(),
  ]);
  assert.equal(csv.suggestedFilename(), 'bluemoon-thong-bao-thu.csv');
  await page.getByRole('row').filter({ hasText: 'DEMO-1303' }).getByRole('button', { name: 'Xem thông báo' }).click();
  await notice.getByRole('heading', { name: 'Thông báo thu tháng ' + year + '-02' }).waitFor();
  const totals = notice.getByLabel('Tổng của thông báo');
  assert.match(await totals.innerText(), /840[.\s]000/);
  assert.match(await totals.innerText(), /50[.\s]000/);
  assert.match(await totals.innerText(), /790[.\s]000/);
  await notice.getByRole('button', { name: 'In thông báo' }).click();
  await page.locator('body[data-printed=yes]').waitFor();
  await page.emulateMedia({ media: 'print' });
  assert.equal(await notice.getByRole('button', { name: 'In thông báo' }).isVisible(), false);
  const pdf = await page.pdf({ format: 'A4', ...(process.env.P02_PDF ? { path: process.env.P02_PDF } : {}) });
  assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, 1);
  console.log('P0.2 Edge mobile passed: fee versions, skipped rows, draft preview, partial-payment notice, CSV and A4 PDF');
} finally {
  await browser.close();
}
