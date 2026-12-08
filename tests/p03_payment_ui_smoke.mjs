// Browser recovery tests against a disposable P0.3 schema.
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE, headless: true });
const baseURL = process.argv[2] || 'http://127.0.0.1:15213';
const owner = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 } });
const setup = await browser.newContext({ baseURL });
const loginName = 'p03_ui_' + randomUUID().slice(0, 8);
const password = randomUUID();
const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()));
const tower = Array.from({ length: 7 }, () => String.fromCharCode(65 + randomInt(26))).join('');
const apartmentCode = tower + '-1203';
const payer = 'Người nộp bí danh giao dịch';
const note = 'Ghi chú riêng thử nghiệm';
const operationSlot = 'bluemoon.pending-payment.';

async function send(context, path, data) {
  const csrf = await (await context.request.get('/api/v1/auth/csrf')).json();
  return context.request.post('/api/v1' + path, { data, headers: { [csrf.headerName]: csrf.token } });
}

async function write(context, path, data, status = 201) {
  const response = await send(context, path, data);
  assert.equal(response.status(), status, await response.text());
  return response.json();
}

async function login(page) {
  await page.goto('/dang-nhap');
  await page.getByLabel('Tên đăng nhập').fill(loginName);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('heading', { name: 'Tổng quan BlueMoon' }).waitFor();
}

function recovery(page) {
  return page.getByRole('region', { name: 'Phục hồi giao dịch' });
}

async function storage(page) {
  const entries = await page.evaluate((prefix) => Object.entries(localStorage).filter(([key]) => key.startsWith(prefix)), operationSlot);
  assert.ok(entries.length <= 1);
  if (!entries.length) return null;
  const [[key, value]] = entries;
  assert.match(key, /^bluemoon\.pending-payment\.\d+$/);
  assert.match(value, /^[a-f0-9-]{36}$/);
  return value;
}

async function review(page, amount) {
  await page.getByLabel('Người nộp').fill(payer);
  await page.getByLabel('Số tiền thực nhận').fill(amount);
  await page.getByLabel('Ghi chú hoặc tham chiếu').fill(note);
  await page.getByRole('button', { name: 'Xem lại', exact: true }).click();
  await page.getByText('Chưa gửi', { exact: true }).waitFor();
}

try {
  await write(setup, '/auth/login', { login: process.env.SMOKE_ADMIN_LOGIN, password: process.env.SMOKE_ADMIN_PASSWORD }, 200);
  let month;
  for (let offset = 3; offset < 30; offset++) {
    const candidate = (year + offset) + '-11';
    const response = await setup.request.get('/api/v1/billing-periods?month=' + candidate);
    if ((await response.json()).total === 0) { month = candidate; break; }
  }
  assert.ok(month);
  await write(setup, '/accounts', { login: loginName, displayName: 'Thủ quỹ trình duyệt', initialPassword: password });
  const apartment = await write(setup, '/apartments', { code: apartmentCode, areaM2: '70' });
  await write(setup, '/residents', { apartmentCode, fullName: 'Chủ hộ trình duyệt', householdLabel: 'Hộ kiểm thử',
    phone: '0000000001', role: 'HEAD', residencyType: 'PERMANENT' });
  const fee = await write(setup, '/fee-types', { name: 'Phí phục hồi ' + tower, description: 'Kiểm thử', unit: 'căn',
    calculationType: 'FLAT', unitPrice: '100000', effectiveMonth: month });
  await write(setup, '/billing-periods', { month });
  const tomorrow = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
  const campaign = await write(setup, '/campaigns', {
    title: 'Quỹ phục hồi ' + tower, purpose: 'Kiểm thử phục hồi', target: '100000', endOn: tomorrow,
  });
  const chargeParams = new URLSearchParams({ apartmentCode, month, feeTypeId: fee.id });
  const dueResponse = await setup.request.get('/api/v1/charges?' + chargeParams);
  const charge = (await dueResponse.json()).items[0];
  const path = '/api/v1/charges/' + charge.id + '/payments';
  let page = await owner.newPage();
  await login(page);

  async function openCharge(current = page) {
    await current.goto('/khoan-phai-thu?' + chargeParams);
    await current.getByRole('button', { name: 'Thu tiền', exact: true }).click();
  }

  await openCharge();
  await review(page, '20000');
  let committed;
  await page.route('**' + path, async (route) => {
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    committed = await result.json();
    await route.abort('connectionreset');
  }, { times: 1 });
  await page.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  await recovery(page).getByText(/Chưa xác định máy chủ đã ghi tiền/).waitFor();
  assert.equal(await storage(page), committed.operationId);
  assert.equal(await page.getByText(/Đã ghi nhận .*(PT|DG)[0-9]{4}-/).count(), 0);
  await page.reload();
  await recovery(page).getByRole('button', { name: 'Kiểm tra giao dịch' }).click();
  await recovery(page).getByText(new RegExp(committed.shortCode)).waitFor();
  assert.equal(await storage(page), null);
  await recovery(page).getByRole('link', { name: 'Xem phiếu thu' }).click();
  await page.getByRole('article').getByText(committed.shortCode).waitFor();

  // The server rejects a stale form after a concurrent balance change.
  await openCharge();
  await review(page, '11000');
  await page.route('**' + path, async (route) => {
    const payload = { ...route.request().postDataJSON(), amount: '90000' };
    const result = await route.fetch({ postData: payload });
    assert.equal(result.status(), 409);
    await route.fulfill({ response: result });
  }, { times: 1 });
  await page.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  await recovery(page).getByText(/Không ghi nhận giao dịch.*vượt số tiền/).waitFor();
  assert.equal(await storage(page), null);

  // The browser closes after a request that was never forwarded.
  await openCharge();
  await review(page, '11000');
  await page.route('**' + path, (route) => route.abort('internetdisconnected'), { times: 1 });
  await page.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  await recovery(page).getByText(/Chưa xác định máy chủ đã ghi tiền/).waitFor();
  const offlineKey = await storage(page);
  await page.close();
  page = await owner.newPage();
  await page.goto('/giao-dich');
  await recovery(page).getByRole('button', { name: 'Kiểm tra giao dịch' }).click();
  await recovery(page).getByText(/Yêu cầu ban đầu vẫn có thể đang chạy/).waitFor();
  assert.equal(await storage(page), offlineKey);
  await openCharge();
  await page.getByText(/Hãy xử lý mã đang chờ/).waitFor();
  page.once('dialog', (dialog) => dialog.accept());
  await recovery(page).getByRole('button', { name: 'Kết thúc mã chưa ghi tiền' }).click();
  await recovery(page).getByText(/Máy chủ xác nhận mã đã kết thúc/).waitFor();
  assert.equal(await storage(page), null);
  const offlineResult = await owner.request.get('/api/v1/payments/operations/' + offlineKey);
  assert.equal((await offlineResult.json()).status, 'CLOSED');

  // Invalidate the authenticated session between fetching CSRF and sending the payment.
  await openCharge();
  await review(page, '11000');
  await page.route('**' + path, async (route) => {
    assert.equal((await send(owner, '/auth/logout')).status(), 204);
    await route.continue();
  }, { times: 1 });
  await page.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  await page.waitForURL('**/dang-nhap');
  const expiredKey = await storage(page);
  assert.ok(expiredKey);
  let unexpectedResends = 0;
  await page.route('**' + path, async (route) => { unexpectedResends++; await route.abort(); });
  await login(page);
  await recovery(page).getByRole('button', { name: 'Kiểm tra giao dịch' }).click();
  await recovery(page).getByText(/Yêu cầu ban đầu vẫn có thể đang chạy/).waitFor();
  assert.equal(await storage(page), expiredKey);
  assert.equal(unexpectedResends, 0);
  page.once('dialog', (dialog) => dialog.accept());
  await recovery(page).getByRole('button', { name: 'Kết thúc mã chưa ghi tiền' }).click();
  await recovery(page).getByText(/Máy chủ xác nhận mã đã kết thúc/).waitFor();

  // A proxy timeout after commit on the contribution path is also recovered by UUID.
  await page.goto('/dong-gop');
  await page.getByRole('row').filter({ hasText: campaign.title }).getByRole('button', { name: 'Ghi tiền góp' }).click();
  await page.getByLabel('Mã căn hộ').fill(apartment.code);
  await page.getByRole('button', { name: 'Tìm căn' }).click();
  await review(page, '12000');
  let contribution;
  await page.route('**/api/v1/payments', async (route) => {
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    contribution = await result.json();
    await route.fulfill({ status: 504, body: 'Gateway Timeout' });
  }, { times: 1 });
  await page.getByRole('button', { name: 'Xác nhận ghi thu' }).click();
  await recovery(page).getByText(/Chưa xác định máy chủ đã ghi tiền/).waitFor();
  await page.goto('/');
  await recovery(page).getByRole('button', { name: 'Kiểm tra giao dịch' }).click();
  await recovery(page).getByText(new RegExp(contribution.shortCode)).waitFor();
  assert.equal(await storage(page), null);

  const ledger = await owner.request.get(path);
  assert.equal((await ledger.json()).total, 1);
  const gifts = await owner.request.get('/api/v1/campaigns/' + campaign.id + '/payments');
  assert.equal((await gifts.json()).total, 1);
  console.log('P0.3 Edge passed: committed response lost, reload, tab closed, offline, expired session and 504 contribution');
} finally {
  await browser.close();
}
