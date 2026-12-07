import { Field } from '../components/Management';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { sessionAction } from '../api/client';

export default function Login({ session, onLogin }) {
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
    <h1>Đăng nhập</h1>
    <p>Sử dụng tài khoản Ban quản trị đã cấp.</p>
    <form onSubmit={submit}>
      <label>Tên đăng nhập<input name="login" autoComplete="username" required maxLength={120} /></label>
      <Field field={{ name: 'password', label: 'Mật khẩu', type: 'password', required: true,
        autoComplete: 'current-password', maxLength: 256 }} />
      {message && <p className="notice" role="alert">{message}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
    </form>
  </section>;
}
