import { Field } from '../components/Management';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Moon } from 'lucide-react';
import { sessionAction } from '../api/client';
import { ErrorState } from '../components/Surface';

export default function Login({ session, onLogin, extra }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();
  if (session) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage('');
    setBusy(true);
    try {
      onLogin(await sessionAction('/auth/login', Object.fromEntries(form)));
      navigate('/', { replace: true });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel login">
    <div className="login-brand">
      <span className="brand-mark"><Moon size={21} aria-hidden="true" /></span>
      <div><strong>BlueMoon</strong><p>Quản lý chung cư</p></div>
    </div>
    <h1>Đăng nhập</h1>
    <p>Sử dụng tài khoản Ban quản trị đã cấp.</p>
    <form onSubmit={submit}>
      <label>Tên đăng nhập<input name="login" autoComplete="username" required maxLength={120} /></label>
      <Field field={{ name: 'password', label: 'Mật khẩu', type: 'password', required: true,
        autoComplete: 'current-password', maxLength: 256 }} />
      {message && <ErrorState>{message}</ErrorState>}
      <button className="primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
    {extra}
  </section>;
}
