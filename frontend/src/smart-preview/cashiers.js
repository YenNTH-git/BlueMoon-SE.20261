import { fail, now, password, profile, save, towers } from './store';

export function manageCashiers({ state, user, method, segments, input }) {
  if (user.role !== 'ADMIN') fail(403, 'Chỉ Ban quản trị được quản lý thủ quỹ.');
  const [, , id, action] = segments;
  if (method === 'GET' && !id) {
    return {
      towers,
      accounts: state.accounts.filter((row) => row.role === 'CASHIER').map(profile),
      requests: state.requests.filter((row) => row.status !== 'APPROVED').map(({ token, ...row }) => row),
    };
  }
  if (method !== 'POST') fail(405, 'Thao tác xem trước không được hỗ trợ.');
  if (action === 'approve' || action === 'reject') {
    const request = state.requests.find((row) => row.id === id);
    if (!request || request.status !== 'PENDING') fail(409, 'Yêu cầu đã được xử lý hoặc không còn tồn tại.');
    if (action === 'reject') {
      const reason = input.reason?.trim();
      if (!reason || reason.length > 500) fail(400, 'Nhập lý do từ chối, tối đa 500 ký tự.');
      Object.assign(request, { status: 'REJECTED', reason });
    } else {
      const towerIds = validateTowers(input.towerIds);
      if (state.accounts.some((row) => row.login === request.login)) fail(409, 'Tên đăng nhập đã được cấp.');
      const accountId = crypto.randomUUID();
      const initialPassword = password();
      state.accounts.push({
        id: accountId, accountId, login: request.login, displayName: request.displayName, role: 'CASHIER',
        authorities: ['ROLE_CASHIER'], status: 'ACTIVE', towerIds, phone: request.phone, email: request.email,
        contact: request.email, createdAt: now(), password: initialPassword,
      });
      Object.assign(request, { status: 'APPROVED', accountId, initialPassword });
    }
    save(state);
    return { status: request.status };
  }
  const account = state.accounts.find((row) => row.id === id && row.role === 'CASHIER' && row.status !== 'DELETED');
  if (!account) fail(404, 'Không tìm thấy tài khoản thủ quỹ.');
  switch (action) {
    case 'assign': account.towerIds = validateTowers(input.towerIds); break;
    case 'lock': account.status = 'LOCKED'; break;
    case 'unlock': account.status = 'ACTIVE'; break;
    case 'remove': account.status = 'DELETED'; break;
    case 'reset':
      if (typeof input.newPassword !== 'string' || input.newPassword !== input.confirmPassword || input.newPassword.length < 8 ||
          new TextEncoder().encode(input.newPassword ?? '').length > 72) fail(400, 'Kiểm tra hai trường mật khẩu mới.');
      account.password = input.newPassword;
      break;
    default: fail(404, 'Thao tác chưa được hỗ trợ.');
  }
  save(state);
  return profile(account);
}

function validateTowers(values) {
  if (!Array.isArray(values) || !values.length || values.some((id) => !towers.some((tower) => tower.id === id))) {
    fail(400, 'Chọn ít nhất một tòa nhà hợp lệ.');
  }
  return [...new Set(values)];
}
