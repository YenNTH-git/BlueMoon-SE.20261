import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Management, { Field } from '../components/Management';
import { sessionAction } from '../api/client';
import { confirmNewPassword, newPassword, confirmPassword } from './AccountPassword';
import { StatusBadge } from '../components/Surface';
import { CashierRegistrationQueue } from './CashierRegistration';

const statuses = [['ACTIVE', 'Hoạt động'], ['LOCKED', 'Đã khóa'], ['DELETED', 'Đã xóa']];
const accountStatusLabel = (status) => statuses.find(([key]) => key === status)?.[1] ?? status;
const columns = [
  ['Tên đăng nhập', (row) => row.login],
  ['Tên hiển thị', (row) => row.displayName],
  ['Trạng thái', (row) => <StatusBadge tone={{ ACTIVE: 'success', LOCKED: 'warning' }[row.status]}>
    {accountStatusLabel(row.status)}</StatusBadge>],
];
const filters = [
  { name: 'search', label: 'Tên đăng nhập hoặc tên hiển thị' },
  { name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ...statuses] },
];
const displayName = { name: 'displayName', label: 'Họ tên hiển thị', required: true, maxLength: 150 };
const accountFields = (row) => row.id ? [displayName] : [
  { name: 'login', label: 'Tên đăng nhập', required: true, pattern: '[A-Za-z0-9._\\-]{3,120}' },
  displayName,
  { ...newPassword, name: 'initialPassword', label: 'Mật khẩu ban đầu' },
];
const accountDetail = [...columns, ['Vai trò', () => 'Thủ quỹ'],
  ['ID người cấp tài khoản', (row) => row.createdBy]];

export default function Accounts() {
  const [params, setParams] = useSearchParams();
  const requests = params.get('tab') === 'requests';
  return <>
    <nav className="management-actions residency-tabs" aria-label="Quản lý thủ quỹ">
      <button className={requests ? 'outline' : 'primary'} aria-pressed={!requests}
        onClick={() => setParams({})}>Tài khoản</button>
      <button className={requests ? 'primary' : 'outline'} aria-pressed={requests}
        onClick={() => setParams({ tab: 'requests' })}>Yêu cầu đăng ký</button>
    </nav>
    {requests ? <CashierRegistrationQueue /> : <AccountList />}
  </>;
}

function AccountList() {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reset, setReset] = useState(null);
  const [version, setVersion] = useState(0);
  const resetHeading = useRef(null);
  const resetTrigger = useRef(null);
  useEffect(() => {
    if (reset) resetHeading.current?.focus();
  }, [reset]);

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
    const validationError = confirmNewPassword(values);
    if (validationError) {
      setNotice({ message: validationError, error: true });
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
    <Management refreshKey={version} title="Tài khoản thủ quỹ" description="Cấp tài khoản nội bộ và quản lý quyền truy cập của thủ quỹ."
      endpoint="/accounts" columns={columns} filters={filters} fields={accountFields} detail={accountDetail}
      canEdit={(row) => row.status !== 'DELETED'}
      actions={(row) => row.status === 'DELETED' ? null : <>
        <button className="outline" disabled={busy} onClick={() => update(row, false)}>{row.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa'}</button>
        <button className="outline" disabled={busy} onClick={(event) => {
          resetTrigger.current = event.currentTarget;
          setReset(row);
          setNotice(null);
        }}>Đặt lại mật khẩu</button>
        <button className="outline button-danger" disabled={busy} onClick={() => update(row, true)}>Xóa</button>
      </>} />
    {reset && <section className="panel management">
      <h2 ref={resetHeading} tabIndex={-1}>Đặt lại mật khẩu · {reset.login}</h2>
      <form className="management-form" key={reset.id} onSubmit={resetPassword}>
        <div className="management-fields">
          <Field field={newPassword} />
          <Field field={confirmPassword} />
        </div>
        <div className="management-actions">
          <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu mật khẩu'}</button>
          <button type="button" className="outline" disabled={busy} onClick={() => {
            setReset(null);
            resetTrigger.current?.focus();
          }}>Hủy</button>
        </div>
      </form>
    </section>}
  </>;
}
