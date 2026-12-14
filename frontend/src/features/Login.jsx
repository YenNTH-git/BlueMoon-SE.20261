import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { sessionAction } from '../api/client';
import { ErrorState } from '../components/Surface';

export default function Login({ session, onLogin, extra }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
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

  return <section className="panel login login-screen" aria-labelledby="login-heading">
    <header className="login-brand">
      <BrandMark />
      <h1 id="login-heading">Đăng nhập</h1>
      <p>Sử dụng tài khoản để truy cập BlueMoon</p>
    </header>
    <form onSubmit={submit}>
      <div className="login-control">
        <UserRound size={24} className="login-control-icon" aria-hidden="true" />
        <input name="login" aria-label="Tên đăng nhập" placeholder="Tên đăng nhập" autoComplete="username"
          autoCapitalize="none" spellCheck={false} required maxLength={120} />
      </div>
      <div className="login-control">
        <LockKeyhole size={24} className="login-control-icon" aria-hidden="true" />
        <input id="login-password" name="password" type={passwordVisible ? 'text' : 'password'} aria-label="Mật khẩu"
          placeholder="Mật khẩu" autoComplete="current-password" required maxLength={256} />
        <button type="button" className="login-password-toggle" aria-controls="login-password"
          aria-label={passwordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          onClick={() => setPasswordVisible((visible) => !visible)}>
          {passwordVisible ? <Eye size={22} aria-hidden="true" /> : <EyeOff size={22} aria-hidden="true" />}
        </button>
      </div>
      <details className="login-help">
        <summary>Quên mật khẩu?</summary>
        <p>Liên hệ Ban quản trị BlueMoon để được hỗ trợ đặt lại mật khẩu.</p>
      </details>
      {message && <ErrorState>{message}</ErrorState>}
      <button type="submit" className="primary login-submit" disabled={busy}>
        {busy ? 'Đang đăng nhập…' : 'Đăng nhập'} <ArrowRight size={21} aria-hidden="true" />
      </button>
    </form>
    <footer className="login-footer">
      {extra ?? <p>Chưa có tài khoản thủ quỹ? <Link to="/dang-ky-thu-quy" aria-label="Đăng ký ngay tài khoản thủ quỹ">Đăng ký ngay</Link></p>}
    </footer>
  </section>;
}
