import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Database, RefreshCw, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { modules } from '../modules';

export default function Overview({ isAdmin }) {
  const [attempt, setAttempt] = useState(0);
  const [check, setCheck] = useState({ state: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    api('/health', { signal: controller.signal })
      .then((data) => {
        if (data.status !== 'UP' || data.database !== 'UP') throw new Error('Dịch vụ chưa sẵn sàng.');
        setCheck({ state: 'ready', time: new Date() });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setCheck({ state: 'error', message: error.message });
      });
    return () => controller.abort();
  }, [attempt]);

  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-label">BAN QUẢN TRỊ CHUNG CƯ</span>
        <h1>Tổng quan BlueMoon</h1>
        <p>Truy cập các phân hệ quản lý cư trú, khoản thu và đóng góp từ một nơi.</p>
      </div>
      <div className="orbit" aria-hidden="true"><span /><i /></div>
    </section>
    <section className="panel status-panel" aria-labelledby="system-title">
      <div className="section-heading">
        <div className="heading-icon"><Activity size={21} /></div>
        <div><h2 id="system-title">Trạng thái hệ thống</h2><p>Kiểm tra kết nối đến máy chủ và MySQL.</p></div>
        <button className="outline refresh" disabled={check.state === 'loading'} onClick={() => {
          setCheck({ state: 'loading' });
          setAttempt((value) => value + 1);
        }}><RefreshCw size={17} /> Kiểm tra lại</button>
      </div>
      <div className="status-grid" aria-live="polite">
        <div><Server size={20} /><span>Máy chủ API</span><strong className={check.state}>
          {{ loading: 'Đang kiểm tra', ready: 'Hoạt động', error: 'Chưa sẵn sàng' }[check.state]}</strong></div>
        <div><Database size={20} /><span>Cơ sở dữ liệu</span><strong className={check.state}>
          {{ loading: 'Đang kiểm tra', ready: 'Đã kết nối', error: 'Chưa xác nhận' }[check.state]}</strong></div>
      </div>
      {check.state === 'error' && <p role="alert" className="notice">{check.message}</p>}
      {check.time && <p className="checked">Lần kiểm tra gần nhất {check.time.toLocaleTimeString('vi-VN')}</p>}
    </section>
    <section aria-labelledby="modules-title" className="module-section">
      <h2 id="modules-title">Phân hệ quản lý</h2>
      <div className="tiles">
        {modules.filter((item) => !item.adminOnly || isAdmin).map((item) => <Link className="tile panel" key={item.path} to={item.path}>
          <div className="tile-top"><span className="heading-icon"><item.icon size={21} /></span><ArrowUpRight size={17} aria-hidden="true" /></div>
          <h3>{item.label}</h3><p>{item.detail}</p>
          {!item.ready && <span className="pending-label">Chưa triển khai</span>}
        </Link>)}
      </div>
    </section>
  </>;
}
