import { activeAccount, fail, getScope, now, profile, read, save, setAccount, towers } from './store';
import { manageCashiers } from './cashiers';
import { housingRequest } from './housing';
import { billingRequest } from './billing';
import { dashboardRequest } from './dashboard';
import { historyRequest } from './history';

function register(state, input) {
  const { displayName, login, phone, email, towerId, note } = input;
  const fields = {};
  if (!displayName || displayName.length < 3 || displayName.length > 150) fields.displayName = 'Nhập họ tên từ 3 đến 150 ký tự.';
  if (!/^[a-z0-9._-]{3,120}$/i.test(login)) fields.login = 'Tên đăng nhập phải có 3–120 ký tự hợp lệ.';
  if (!/^\+?[\d .()-]{8,20}$/.test(phone)) fields.phone = 'Nhập số điện thoại hợp lệ.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = 'Nhập email hợp lệ.';
  if (!towers.some(({ id }) => id === towerId)) fields.towerId = 'Chọn tòa nhà.';
  if (note?.length > 500) fields.note = 'Ghi chú có tối đa 500 ký tự.';
  if (Object.keys(fields).length) fail(400, 'Kiểm tra các trường được đánh dấu.', fields);
  if (state.accounts.some((row) => row.login === login.toLowerCase())) {
    fail(409, 'Tên đăng nhập đã được sử dụng trong bản mô phỏng.', undefined, 'PREVIEW_LOGIN_TAKEN');
  }
  if (state.requests.some((row) => row.login === login.toLowerCase() || row.email === email.toLowerCase())) {
    fail(409, 'Thông tin này đã có yêu cầu trong bản mô phỏng.', undefined, 'PREVIEW_DUPLICATE_REQUEST');
  }
  const token = crypto.randomUUID();
  state.requests.push({
    id: crypto.randomUUID(), token, displayName, login: login.toLowerCase(), phone,
    email: email.toLowerCase(), towerId, note, status: 'PENDING', createdAt: now(),
  });
  save(state);
  return { token };
}

function registrationStatus(state, token) {
  const request = state.requests.find((row) => row.token === token);
  if (!request) fail(404, 'Không tìm thấy yêu cầu với mã tra cứu này.');
  const approved = state.accounts.find((row) => row.id === request.accountId);
  return {
    status: request.status, reason: request.reason,
    credential: approved?.status === 'ACTIVE' && request.initialPassword &&
      approved.password === request.initialPassword ? { login: approved.login, password: request.initialPassword } : undefined,
  };
}

export async function previewRequest(path, options = {}) {
  options.signal?.throwIfAborted();
  await new Promise((resolve) => setTimeout(resolve, 60));
  options.signal?.throwIfAborted();
  const run = () => {
    options.signal?.throwIfAborted();
    return dispatch(path, options);
  };
  if ((options.method ?? 'GET') !== 'GET' && navigator.locks) {
    return navigator.locks.request('bluemoon.smart-preview.state', run);
  }
  return run();
}

function dispatch(path, options) {
  const state = read();
  const user = activeAccount(state);
  const method = options.method ?? 'GET';
  const url = new URL(path, 'http://preview.invalid');
  const segments = url.pathname.split('/').slice(1).map(decodeURIComponent);
  const input = options.body ? JSON.parse(options.body) : {};
  if (url.pathname === '/auth/csrf') return { headerName: 'X-Preview-CSRF', token: 'preview' };
  if (url.pathname === '/health') return { status: 'UP', database: 'UP' };
  if (url.pathname === '/auth/login' && method === 'POST') {
    const found = state.accounts.find((row) => row.login === input.login?.trim().toLowerCase() && row.password === input.password && row.status === 'ACTIVE');
    if (!found) fail(401, 'Tên đăng nhập hoặc mật khẩu không hợp lệ.');
    setAccount(found.id);
    return profile(found);
  }
  if (url.pathname === '/auth/logout' && method === 'POST') {
    setAccount(null);
    return null;
  }
  if (url.pathname === '/smart/registration-towers' && method === 'GET') return towers;
  if (url.pathname === '/smart/registrations' && method === 'POST') return register(state, input);
  if (url.pathname === '/smart/registration-status' && method === 'POST') return registrationStatus(state, input.token);
  if (!user) fail(401, 'Vui lòng đăng nhập.');
  if (url.pathname === '/me') {
    if (method === 'PATCH') {
      if (typeof input.displayName === 'string') {
        if (input.displayName.trim().length < 3) fail(400, 'Tên hiển thị cần ít nhất 3 ký tự.');
        user.displayName = input.displayName.trim();
      }
      if (Object.hasOwn(input, 'contact')) user.contact = input.contact;
      save(state);
    }
    return profile(user);
  }
  if (url.pathname === '/me/password' && method === 'POST') {
    if (input.currentPassword !== user.password) fail(400, 'Mật khẩu hiện tại không đúng.');
    if (typeof input.newPassword !== 'string' || input.newPassword.length < 8 ||
        new TextEncoder().encode(input.newPassword).length > 72 || input.newPassword !== input.confirmPassword) {
      fail(400, 'Kiểm tra mật khẩu mới và xác nhận mật khẩu.');
    }
    user.password = input.newPassword;
    save(state);
    setAccount(null);
    return null;
  }
  if (method === 'GET' && ['/dashboard', '/apartments', '/charges', '/transactions', '/transactions/export',
    '/reports/fees', '/reports/campaigns', '/reports/residency', '/reports/export'].includes(url.pathname)) {
    const scope = getScope(user);
    if (!url.searchParams.has('tower') && scope) url.searchParams.set('tower', scope);
  }
  return authenticatedRequest({ state, user, method, url, segments, input, headers: options.headers });
}

function authenticatedRequest(context) {
  if (context.segments[0] === 'smart' && context.segments[1] === 'cashiers') return manageCashiers(context);
  if (['dashboard', 'reports'].includes(context.segments[0])) return dashboardRequest(context);
  if (context.segments[0] === 'transactions') return historyRequest(context);
  if (['apartments', 'households', 'residents'].includes(context.segments[0])) return housingRequest(context);
  if (['charges', 'billing-periods', 'fee-types', 'payments', 'campaigns', 'contribution-household']
    .includes(context.segments[0])) return billingRequest(context);
  fail(404, 'Chức năng này chưa có dữ liệu trong Smart UI Preview.');
}
