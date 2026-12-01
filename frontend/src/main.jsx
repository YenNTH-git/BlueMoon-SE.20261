import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './features/Login';
import Overview from './features/Overview';
import { api, sessionAction } from './api/client';
import { modules } from './modules';
import './styles.css';

function Placeholder({ item }) {
  return <section className="panel placeholder">
    <span className="heading-icon"><item.icon size={24} /></span>
    <h1>{item.label}</h1>
    <p>{item.detail}</p>
    <p className="notice neutral">Chưa triển khai. Bắt đầu theo kế hoạch Sprint {item.sprint}.</p>
    <Link to="/">Về tổng quan</Link>
  </section>;
}

function App() {
  const [session, setSession] = useState(null);
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api('/me', { signal: controller.signal }).then(setSession).catch(() => {});
    return () => controller.abort();
  }, []);

  async function logout() {
    try {
      await sessionAction('/auth/logout');
      setSession(null);
      setNotice({ message: 'Đã đăng xuất.' });
    } catch (error) {
      setNotice({ message: error.message, error: true });
    }
  }

  return <>
    {notice && <div className={notice.error ? 'toast notice' : 'toast'} role={notice.error ? 'alert' : 'status'}>
      {notice.message}<button onClick={() => setNotice(null)} aria-label="Đóng thông báo">×</button>
    </div>}
    <Routes>
      <Route element={<Layout session={session} onLogout={logout} />}>
        <Route index element={<Overview />} />
        <Route path="/dang-nhap" element={<Login session={session} onLogin={setSession} />} />
        {modules.map((item) => <Route key={item.path} path={item.path} element={<Placeholder item={item} />} />)}
        <Route path="*" element={<section className="panel placeholder"><h1>Không tìm thấy trang</h1><Link to="/">Về tổng quan</Link></section>} />
      </Route>
    </Routes>
  </>;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
