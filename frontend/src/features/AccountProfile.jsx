import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../components/Management';
import { sessionAction } from '../api/client';
import useApiData from '../api/useApiData';
import { ErrorState, LoadingState, StatusBadge } from '../components/Surface';

const roles = { ADMIN: 'Quản trị viên', CASHIER: 'Thủ quỹ', USER: 'Chủ hộ' };
const statuses = { ACTIVE: 'Hoạt động', LOCKED: 'Đã khóa', DELETED: 'Đã xóa' };

function validContact(value) {
  return !value || /^[^\s@\p{Cc}]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/u.test(value)
    || (/^\+?[0-9][0-9 ().-]*[0-9]$/.test(value) && /^[0-9]{8,15}$/.test(value.replace(/[^0-9]/g, '')));
}

export default function AccountProfile({ onProfileUpdated, readOnly = false }) {
  const [revision, setRevision] = useState(0);
  const { data, error } = useApiData('/me?version=' + revision);
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const profile = saved ?? data;
  const form = useRef(null);
  const editButton = useRef(null);
  useEffect(() => {
    if (editing) form.current?.elements.namedItem('displayName')?.focus();
  }, [editing]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const displayName = values.displayName.trim();
    const contact = values.contact.trim();
    const previousContact = profile.contact ?? '';
    if (!displayName || /[\u0000-\u001f\u007f-\u009f]/.test(displayName)) {
      setFeedback({ error: true, field: 'displayName', message: 'Nhập họ tên hợp lệ trên một dòng.' });
      return;
    }
    if (contact !== previousContact && !validContact(contact)) {
      setFeedback({ error: true, field: 'contact', message: 'Nhập một địa chỉ email hoặc số điện thoại hợp lệ.' });
      return;
    }
    if (!window.confirm('Lưu thông tin hồ sơ cá nhân?')) return;
    const changes = { displayName };
    if (contact !== previousContact) changes.contact = contact || null;
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await sessionAction('/me', changes, 'PATCH');
      setSaved(updated);
      onProfileUpdated(updated);
      setEditing(false);
      setFeedback({ message: 'Đã lưu hồ sơ cá nhân.' });
    } catch (problem) {
      const field = Object.keys(problem.fieldErrors ?? {})[0];
      setFeedback({ error: true, field, message: (field && problem.fieldErrors[field]) || problem.message });
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel management account-profile">
    <div className="management-head">
      <div><h1>{readOnly ? 'Tài khoản cá nhân' : 'Hồ sơ cá nhân'}</h1>
        {!readOnly && <p>Xem thông tin tài khoản và cập nhật thông tin liên hệ của bạn.</p>}</div>
      {profile && !readOnly && !editing && <button ref={editButton} className="primary" onClick={() => { setEditing(true); setFeedback(null); }}>Sửa hồ sơ</button>}
    </div>
    {error && !profile ? <ErrorState onRetry={() => setRevision((value) => value + 1)}>{error}</ErrorState>
      : !profile ? <LoadingState>Đang tải hồ sơ…</LoadingState> : <>
        <dl className="account-facts">
          <div><dt>Tên đăng nhập</dt><dd>{profile.login}</dd></div>
          <div><dt>Họ tên hiển thị</dt><dd>{profile.displayName}</dd></div>
          <div><dt>Vai trò</dt><dd>{roles[profile.role]}</dd></div>
          <div><dt>Trạng thái</dt><dd><StatusBadge tone={{ ACTIVE: 'success', LOCKED: 'warning' }[profile.status]}>
            {statuses[profile.status] ?? 'Chưa ghi nhận'}
          </StatusBadge></dd></div>
          <div><dt>Liên hệ</dt><dd>{profile.contact || 'Chưa cung cấp'}</dd></div>
        </dl>
        {!editing && <Link className="outline" to="/doi-mat-khau">Đổi mật khẩu</Link>}
      </>}
    {feedback && !feedback.field && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'notice' : 'success'}>{feedback.message}</p>}
    {editing && <form ref={form} className="management-form" onSubmit={submit}>
      <div className="management-fields">
        <Field field={{ name: 'displayName', label: 'Họ tên hiển thị', maxLength: 150, required: true, autoComplete: 'name' }}
          value={profile.displayName} error={feedback?.field === 'displayName' ? feedback.message : undefined} />
        <Field field={{ name: 'contact', label: 'Liên hệ (email hoặc điện thoại)', maxLength: 180 }}
          value={profile.contact} error={feedback?.field === 'contact' ? feedback.message : undefined} />
      </div>
      <div className="management-actions">
        <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu hồ sơ'}</button>
        <button type="button" className="outline" disabled={busy} onClick={() => {
          setEditing(false);
          setFeedback(null);
          requestAnimationFrame(() => editButton.current?.focus());
        }}>Hủy</button>
      </div>
    </form>}
  </section>;
}
