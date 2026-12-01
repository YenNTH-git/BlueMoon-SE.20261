import { useState } from 'react';
import Management, { Field } from '../components/Management';
import { sessionAction } from '../api/client';

const roles = [['ADMIN', 'Quản trị'], ['CASHIER', 'Thủ quỹ']];
const statuses = [['ACTIVE', 'Đang hoạt động'], ['INACTIVE', 'Đã khóa']];
const display = (choices, value) => choices.find(([key]) => key === value)?.[1] ?? value;
const columns = [
  ['Tên đăng nhập', (row) => row.login],
  ['Tên hiển thị', (row) => row.displayName],
  ['Vai trò', (row) => display(roles, row.role)],
  ['Trạng thái', (row) => display(statuses, row.status)],
];
const role = { name: 'role', label: 'Vai trò', options: roles, defaultValue: 'CASHIER' };
const name = { name: 'displayName', label: 'Tên hiển thị', required: true, maxLength: 150 };
const password = { type: 'password', required: true };
const login = { name: 'login', label: 'Tên đăng nhập', required: true, pattern: '[A-Za-z0-9._\\-]{3,120}' };

function fields(row) {
  return row.id ? [name, role, { name: 'status', label: 'Trạng thái', options: statuses }]
    : [login, name, role, { ...password, name: 'initialPassword', label: 'Mật khẩu ban đầu', minLength: 12, maxLength: 72 }];
}

export default function Accounts({ isAdmin, onPasswordChanged }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function changePassword(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (values.newPassword !== values.confirmPassword) {
      setError('Nhập lại mật khẩu mới chưa khớp.');
      return;
    }
    if (!window.confirm('Đổi mật khẩu và đăng nhập lại?')) return;
    setError('');
    setBusy(true);
    try {
      await sessionAction('/me/password', { currentPassword: values.currentPassword, newPassword: values.newPassword });
      onPasswordChanged();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    {isAdmin && <Management title="Tài khoản" description="Cấp tài khoản và quản lý quyền của nhân sự."
      endpoint="/accounts" columns={columns} fields={fields} />}
    <section className="panel management">
      <h2>Đổi mật khẩu</h2>
      <form className="management-form" onSubmit={changePassword}>
        <div className="management-fields">
          <Field field={{ ...password, name: 'currentPassword', label: 'Mật khẩu hiện tại', maxLength: 256 }} />
          <Field field={{ ...password, name: 'newPassword', label: 'Mật khẩu mới', minLength: 12, maxLength: 72 }} />
          <Field field={{ ...password, name: 'confirmPassword', label: 'Nhập lại mật khẩu mới', minLength: 12, maxLength: 72 }} />
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
      </form>
    </section>
  </>;
}
