import { useEffect, useState } from 'react';
import Management, { Field } from '../components/Management';
import { api, sessionAction } from '../api/client';

const statuses = [['ACTIVE', 'Hoạt động'], ['LOCKED', 'Đã khóa'], ['DELETED', 'Đã xóa']];
const labelOf = (status) => statuses.find(([key]) => key === status)?.[1] ?? status;
const columns = [
  ['Tên đăng nhập', (row) => row.login],
  ['Tên hiển thị', (row) => row.displayName],
  ['Trạng thái', (row) => labelOf(row.status)],
];
const filters = [
  { name: 'search', label: 'Tên đăng nhập hoặc tên hiển thị' },
  { name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ...statuses] },
];
const password = { type: 'password', required: true };
const newPassword = { ...password, name: 'newPassword', label: 'Mật khẩu mới', minLength: 8, maxLength: 72 };
const confirmPassword = { ...newPassword, name: 'confirmPassword', label: 'Nhập lại mật khẩu mới' };
const accountFields = () => [
  { name: 'login', label: 'Tên đăng nhập', required: true, pattern: '[A-Za-z0-9._\\-]{3,120}' },
  { name: 'displayName', label: 'Tên hiển thị', required: true, maxLength: 150 },
  { ...newPassword, name: 'initialPassword', label: 'Mật khẩu ban đầu' },
];

export default function Accounts({ isAdmin, onPasswordChanged }) {
  const [me, setMe] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api('/me', { signal: controller.signal }).then(setMe).catch((problem) => {
      if (problem.name !== 'AbortError') setProfileError(problem.message);
    });
    return () => controller.abort();
  }, []);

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
      await sessionAction('/me/password', values);
      onPasswordChanged();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function update(row, remove) {
    const nextStatus = row.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    const action = remove ? 'xóa' : row.status === 'ACTIVE' ? 'khóa' : 'mở khóa';
    if (!window.confirm('Xác nhận ' + action + ' tài khoản ' + row.login + '?')) return;
    setNotice(null);
    setBusy(true);
    try {
      const path = '/accounts/' + row.id;
      if (remove) {
        await sessionAction(path, undefined, 'DELETE');
      } else {
        await sessionAction(path, { status: nextStatus }, 'PATCH');
      }
      setNotice({ message: remove ? 'Đã xóa tài khoản thủ quỹ.' : 'Đã cập nhật trạng thái thủ quỹ.' });
      setVersion((value) => value + 1);
    } catch (problem) {
      setNotice({ message: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setNotice(null);
    if (values.newPassword !== values.confirmPassword) {
      setNotice({ message: 'Nhập lại mật khẩu mới chưa khớp.', error: true });
      return;
    }
    if (!window.confirm('Xác nhận đặt lại mật khẩu của ' + reset.login + '?')) return;
    setBusy(true);
    try {
      await sessionAction('/accounts/' + reset.id + '/password', values);
      setReset(null);
      setNotice({ message: 'Đã đặt lại mật khẩu thủ quỹ.' });
    } catch (problem) {
      setNotice({ message: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return <>
    {notice && <p className={notice.error ? 'notice' : 'success'} role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    {isAdmin && <Management key={version} title="Tài khoản thủ quỹ" description="Cấp tài khoản và quản lý truy cập của thủ quỹ."
      endpoint="/accounts" columns={columns} filters={filters} fields={accountFields} createOnly
      actions={(row) => row.status === 'DELETED' ? null : <>
        <button className="outline" disabled={busy} onClick={() => update(row, false)}>{row.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}</button>
        <button className="outline" disabled={busy} onClick={() => { setReset(row); setNotice(null); }}>Đặt lại mật khẩu</button>
        <button className="outline" disabled={busy} onClick={() => update(row, true)}>Xóa</button>
      </>} />}
    {reset && <section className="panel management">
      <h2>Đặt lại mật khẩu · {reset.login}</h2>
      <form className="management-form" key={reset.id} onSubmit={resetPassword}>
        <div className="management-fields">
          <Field field={newPassword} />
          <Field field={confirmPassword} />
        </div>
        <div className="management-actions">
          <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu mật khẩu'}</button>
          <button type="button" className="outline" disabled={busy} onClick={() => setReset(null)}>Hủy</button>
        </div>
      </form>
    </section>}
    <section className="panel management">
      <h2>Tài khoản cá nhân</h2>
      {me ? <dl>
        <div><dt>Tên đăng nhập</dt><dd>{me.login}</dd></div>
        <div><dt>Tên hiển thị</dt><dd>{me.displayName ?? '—'}</dd></div>
        <div><dt>Vai trò</dt><dd>{isAdmin ? 'Quản trị' : 'Thủ quỹ'}</dd></div>
        {me.contact && <div><dt>Liên hệ</dt><dd>{me.contact}</dd></div>}
      </dl> : profileError ? <p className="notice" role="alert">{profileError}</p> : <p role="status">Đang tải tài khoản…</p>}
      <form className="management-form" onSubmit={changePassword}>
        <h3>Đổi mật khẩu</h3>
        <div className="management-fields">
          <Field field={{ ...password, name: 'currentPassword', label: 'Mật khẩu hiện tại', maxLength: 256 }} />
          <Field field={newPassword} />
          <Field field={confirmPassword} />
        </div>
        {error && <p className="notice" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
      </form>
    </section>
  </>;
}
