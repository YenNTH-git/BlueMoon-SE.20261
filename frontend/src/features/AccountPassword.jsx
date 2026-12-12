import { useState } from 'react';
import { Field } from '../components/Management';
import { ErrorState } from '../components/Surface';
import { sessionAction } from '../api/client';
import { usePaymentRecovery } from './PaymentRecovery';

const password = { type: 'password', required: true };
export const newPassword = {
  ...password, name: 'newPassword', label: 'Mật khẩu mới', minLength: 8, maxLength: 72,
  maxBytes: 72, autoComplete: 'new-password',
};
export const confirmPassword = { ...newPassword, name: 'confirmPassword', label: 'Nhập lại mật khẩu mới' };

export function confirmNewPassword(values) {
  if (values.newPassword !== values.confirmPassword) return 'Nhập lại mật khẩu mới chưa khớp.';
  if (new TextEncoder().encode(values.newPassword).length > 72) return 'Mật khẩu tối đa 72 byte UTF-8.';
  return '';
}

export default function AccountPassword({ onPasswordChanged }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const recovery = usePaymentRecovery();

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const validationError = confirmNewPassword(values);
    if (validationError) {
      setError(validationError);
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

  return <section className="panel management password-settings">
    <div className="management-head"><div>
      <h1>Đổi mật khẩu</h1>
      <p>Chọn mật khẩu mới từ 8 ký tự, tối đa 72 byte UTF-8. Sau khi đổi, hãy đăng nhập lại.</p>
    </div></div>
    {recovery?.pending && <p className="notice">Bạn có mã ghi thu đang chờ. Đăng nhập lại bằng chính tài khoản này để kiểm tra kết quả.</p>}
    <form className="management-form" onSubmit={submit}>
      <div className="management-fields">
        <Field field={{ ...password, name: 'currentPassword', label: 'Mật khẩu hiện tại', maxLength: 256, autoComplete: 'current-password' }} />
        <Field field={newPassword} />
        <Field field={confirmPassword} />
      </div>
      {error && <ErrorState>{error}</ErrorState>}
      <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
    </form>
  </section>;
}
