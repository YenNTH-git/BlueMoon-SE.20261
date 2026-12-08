import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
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
const widths = [390, 768, 1024, 1440, 1920];
const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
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
    const multi = await page.locator('dd').filter({ hasText: 'smart-thuquy-ab' }).locator('code').allTextContents();
    await login(...credentials);
    if (stage >= 6) await link('Yêu cầu thủ quỹ chờ duyệt (1)').waitFor();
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
    if (stage >= 6) {
      await page.goto(base);
      await link('Yêu cầu thủ quỹ chờ duyệt (0)').waitFor();
      await heading('Thu phí theo tòa');
      await shot('admin-dashboard');
    }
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
      await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tra cứu căn hộ' }).click();
      await page.getByRole('heading', { name: 'Căn hộ', exact: true, level: 1 }).waitFor();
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
    if (stage >= 5) {
      await page.goto(base + '/danh-muc-phi');
      await page.getByText('Phí dịch vụ', { exact: true }).waitFor();
      await page.getByRole('row').filter({ hasText: 'Phí dịch vụ' }).getByRole('button', { name: 'Đơn giá' }).click();
      await heading('Đơn giá · Phí dịch vụ');
      await page.goto(base + '/ky-thu');
      await heading('Kỳ thu');
      const [year, month] = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' })
        .format(new Date()).split('-').map(Number);
      const future = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
      await button('Thêm mới').click();
      await fill('Tháng của kỳ', future);
      await button('Lưu').click();
      await page.getByRole('row').filter({ hasText: future }).getByRole('button', { name: 'Xem khoản thu' }).click();
      await page.getByLabel('Tôi đã rà soát cảnh báo phát sinh của kỳ này').check();
      await button('Chốt kỳ').click();
      await page.getByRole('dialog').waitFor();
      await shot('finalization-dialog');
      await button('Xác nhận chốt kỳ').click();
      await page.getByRole('status').getByText('Đã chốt kỳ.', { exact: false }).waitFor();
      await button('Đăng xuất').click();
      await heading('Đăng nhập');
      await login(...issued);
      await page.goto(base + '/khoan-phai-thu?apartmentCode=A-0101&month=' + future);
      const feeRow = page.getByRole('row').filter({ hasText: 'Phí quản lý' });
      await feeRow.getByRole('button', { name: 'Thu tiền' }).click();
      await fill('Số tiền thực nhận (₫)', '20000');
      await button('Xem lại').click();
      await heading('Xác nhận đã thực nhận');
      await shot('payment-review');
      await button('Xác nhận ghi thu').click();
      await feeRow.getByText('Thu một phần', { exact: true }).waitFor();
      await feeRow.getByRole('button', { name: 'Thu tiền' }).click();
      await button('Thu toàn bộ số còn lại').click();
      assert.equal(await page.getByLabel('Số tiền thực nhận (₫)').inputValue(), '100000');
      await button('Xem lại').click();
      await button('Xác nhận ghi thu').click();
      await feeRow.getByText('Đã thanh toán', { exact: true }).waitFor();
      if (stage >= 7) {
        await link('In phiếu thu').click();
        await heading('Phiếu thu phí');
        const receipt = page.locator('.print-document');
        const code = (await receipt.getByText(/^PT\d{4}-\d{4}$/).innerText()).trim();
        if (stage >= 8) {
          const replay = await page.evaluate(async () => {
            const { api, sessionAction } = await import('/src/api/client.js');
            const id = new URLSearchParams(location.search).get('receipt');
            const row = await api('/transactions/' + id + '/receipt');
            const endpoint = '/charges/' + row.chargeId + '/payments';
            const headers = { 'Idempotency-Key': row.operationId, 'X-Payment-Account': (await api('/me')).accountId };
            const input = { payerName: row.payerName, amount: row.amount, method: row.method, note: row.note };
            const repeated = await sessionAction(endpoint, input, 'POST', headers);
            const result = await api('/payments/operations/' + row.operationId);
            const history = await api(endpoint);
            return { sameReceipt: repeated.id === row.id && result.id === row.id && result.status === 'COMMITTED',
              copies: history.items.filter((payment) => payment.id === row.id).length };
          });
          assert.deepEqual(replay, { sameReceipt: true, copies: 1 });
        }
        await page.emulateMedia({ media: 'print' });
        assert.equal(await receipt.getByText('Phiếu mẫu · Dữ liệu mô phỏng').isVisible(), true);
        assert.equal(await page.locator('.workspace-header').isVisible(), false);
        const pdf = await page.pdf({ path: path.join(out, 'receipt-a4.pdf'), preferCSSPageSize: true });
        assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1);
        await page.emulateMedia({ media: 'screen' });
        await shot('receipt-detail');
        await button('Đóng phiếu').click();
        await fill('Mã GD, căn, người nộp hoặc nội dung', code);
        await button('Tìm kiếm').click();
        const matched = page.getByRole('row').filter({ hasText: code });
        await matched.getByText(code, { exact: true }).waitFor();
        assert.equal(await page.getByRole('row').count(), 2);
        const downloadReady = page.waitForEvent('download');
        await button('Xuất CSV theo bộ lọc').click();
        const download = await downloadReady;
        const csv = await readFile(await download.path(), 'utf8');
        assert.ok(csv.includes(code));
        await matched.getByRole('button', { name: 'Chi tiết' }).click();
        await link('Mở hồ sơ căn hộ').click();
        await heading('Lịch sử giao dịch');
        await page.getByText(code, { exact: true }).waitFor();
        await shot('apartment-payment-history');
        console.log('PASS UI-S7 same receipt code in lookup, CSV, apartment history and one-page A4 print');
      }
      console.log('PASS UI-S5 fee prices, draft review, confirmation, partial and full collection');
    }
    if (stage >= 6) {
      await page.goto(base);
      await heading('Giao dịch của bạn hôm nay');
      await page.getByText('Phạm vi: Tòa A', { exact: true }).waitFor();
      await page.locator('dd').filter({ hasText: /120\.000/ }).first().waitFor();
      await shot('cashier-dashboard-one-tower');
      await button('Đăng xuất').click();
      await heading('Đăng nhập');
      await login(...multi);
      await page.getByLabel('Phạm vi tòa nhà', { exact: true }).selectOption('B');
      await link('Tra cứu căn hộ').first().click();
      await page.getByRole('heading', { name: 'Căn hộ', exact: true, level: 1 }).waitFor();
      await page.getByText('B-0301', { exact: true }).waitFor();
      assert.equal(await page.getByText('A-0101', { exact: true }).count(), 0);
      await shot('cashier-tower-filter');
      console.log('PASS UI-S6 pending count, personal totals and persistent tower scope');
    }
    if (stage >= 8) {
      const dashboardSnapshots = async (role) => {
        await page.goto(base);
        await heading('Tổng quan BlueMoon');
        await heading('Trạng thái preview');
        await heading(role === 'ADMIN' ? 'Thu phí theo tòa' : 'Giao dịch của bạn hôm nay');
        for (const width of widths) {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
          assert.equal(await noOverflow(), true, role + ' Dashboard at ' + width);
          await shot(role + '-' + width);
          if (width < 1024) {
            const menu = button('Mở menu');
            await menu.focus();
            await page.keyboard.press('Enter');
            const drawer = page.getByRole('dialog');
            await drawer.waitFor();
            assert.equal(await button('Đóng menu').evaluate((element) => document.activeElement === element), true);
            await shot(role + '-' + width + '-sidebar');
            await page.keyboard.press('Escape');
            await drawer.waitFor({ state: 'hidden' });
            assert.equal(await menu.evaluate((element) => document.activeElement === element), true);
          }
        }
      };
      await dashboardSnapshots('CASHIER');
      await page.goto(base + '/dong-gop');
      await button('Ghi tiền góp').click();
      await fill('Mã căn hộ', 'B-0301');
      await button('Tìm căn').click();
      await fill('Số tiền thực nhận (₫)', '50000');
      await button('Xem lại').click();
      await button('Xác nhận ghi thu').click();
      await link('In phiếu đóng góp').click();
      await heading('Phiếu thu đóng góp');
      await page.locator('.print-document').getByText(/^DG\d{4}-\d{4}$/).waitFor();
      await shot('contribution-receipt');
      await button('Đăng xuất').click();
      await heading('Đăng nhập');
      for (const width of widths) {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        assert.equal(await noOverflow(), true, 'Login at ' + width);
        await shot('GUEST-' + width);
      }
      await link('Đăng ký thủ quỹ').click();
      await fill('Họ và tên', 'Người thử bị từ chối');
      await fill('Tên đăng nhập mong muốn', 'smart-rejected');
      await fill('Số điện thoại', '0900000134');
      await fill('Email', 'smart-rejected@example.test');
      await page.getByLabel('Tòa nhà mong muốn phụ trách').selectOption('B');
      await button('Gửi yêu cầu').click();
      await page.getByRole('status').getByText('Yêu cầu đăng ký đã được gửi', { exact: false }).waitFor();
      const deniedToken = await page.getByRole('status').locator('code').innerText();
      await login(...credentials);
      await page.goto(base + '/tai-khoan?status=PENDING');
      await button('Chi tiết smart-rejected').click();
      await button('Từ chối').click();
      await fill('Lý do từ chối', 'Phạm vi cần xác minh.');
      await button('Xác nhận từ chối').click();
      await page.getByText('Không có thủ quỹ hoặc yêu cầu phù hợp.').waitFor();
      await button('Đã từ chối').click();
      await button('Chi tiết smart-rejected').waitFor();
      await dashboardSnapshots('ADMIN');
      await button('Đăng xuất').click();
      await heading('Đăng nhập');
      await page.goto(base + '/trang-thai-dang-ky');
      await fill('Mã tra cứu', deniedToken);
      await button('Kiểm tra trạng thái').click();
      await page.getByRole('status').getByText('Đã từ chối', { exact: true }).waitFor();
      assert.equal(await page.getByRole('status').locator('code').count(), 0);
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(await noOverflow(), true);
      await shot('rejected-mobile');
      console.log('PASS UI-S8 responsive at five widths, keyboard drawer and rejected registration');
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(networkApis, []);
  if (stage >= 8) {
    const screenshots = (await readdir(out)).filter((name) => name.endsWith('.png'));
    await writeFile(path.join(out, 'results.json'), JSON.stringify({
      browser: browser.version(), check: 'PASS', stage, widths, screenshots, networkApis, errors,
      flows: ['registration and private lookup', 'approval and refusal', 'tower scope', 'apartment profiles',
        'billing finalization', 'partial and full payment', 'idempotency and recovery', 'contribution receipt',
        'dashboard reconciliation', 'lookup and CSV', 'A4', 'keyboard drawer'],
    }, null, 2));
    const comparison = ['ADMIN', 'CASHIER', 'GUEST'].flatMap((role) => widths.map((width) => {
      const name = role + '-' + width + '.png';
      return '<tr><th scope="row">'+role+' · '+width+' px</th><td><a href="../ui-s1/'+name+'">Trước · UI-S1</a></td><td><a href="'+name+'">Sau · UI-S8</a></td></tr>';
    })).join('');
    const gallery = screenshots.map((name) => '<li><a href="'+name+'">'+name+'</a></li>').join('');
    await writeFile(path.join(out, 'index.html'), '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BlueMoon Smart UI</title><style>body{font:1rem/1.6 system-ui;color:#102244;max-width:64rem;margin:auto;padding:1rem;background:#f2f5f9}table{border-collapse:collapse;background:white}td,th{border:1px solid #dce4ee;padding:.5rem;text-align:left}a{color:#1d4ed8}</style><h1>BlueMoon Smart UI · Trước và sau</h1><p>Ảnh Playwright dùng dữ liệu mô phỏng.</p><p><a href="http://127.0.0.1:15208/">Mở preview tương tác</a> · <a href="results.json">Kết quả kiểm thử</a> · <a href="receipt-a4.pdf">Phiếu mẫu A4</a></p><table><thead><tr><th>Vai trò và chiều rộng</th><th>Trước</th><th>Sau</th></tr></thead><tbody>'+comparison+'</tbody></table><h2>Ảnh theo luồng</h2><ul>'+gallery+'</ul></html>');
  }
  console.log('PASS UI-S2 registration, capability lookup, pending/error, mobile and network isolation');
} finally {
  await browser.close();
}
