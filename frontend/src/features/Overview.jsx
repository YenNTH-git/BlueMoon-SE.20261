import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Database, RefreshCw, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import useApiData from '../api/useApiData';
import { modules } from '../modules';
import { FeeSummary, MetricList, money } from './FinancialSummary';
import { PaymentTable } from './Transactions';

export default function Overview({ isAdmin }) {
  const [attempt, setAttempt] = useState(0);
  const [check, setCheck] = useState({ state: 'loading' });
  const [month, setMonth] = useState('');
  const { data, error } = useApiData('/dashboard' + (month && isAdmin ? '?' + new URLSearchParams({ month }) : ''));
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
        <span className="hero-label">{isAdmin ? 'BAN QUẢN TRỊ CHUNG CƯ' : 'THỦ QUỸ'}</span>
        <h1>Tổng quan BlueMoon</h1>
        <p>Truy cập các phân hệ quản lý cư trú, khoản thu và đóng góp từ một nơi.</p>
      </div>
      <div className="orbit" aria-hidden="true"><span /><i /></div>
    </section>
    <section className="panel management">
      <div className="management-head">
        <h2>{isAdmin ? 'Tình hình chung cư' : 'Tình hình thu tiền hôm nay'}</h2>
        {isAdmin && <label>Kỳ thu<input type="month" value={month || data?.month || ''} onChange={(event) => setMonth(event.target.value)} /></label>}
      </div>
      {error ? <p className="notice" role="alert">{error}</p> : !data ? <p role="status">Đang tải số liệu…</p> :
        isAdmin ? <AdminSummary data={data} /> : <>
          <MetricList entries={[
            ['Phí thu hôm nay', money(data.feeToday)], ['Tiền góp hôm nay', money(data.contributionToday)],
            ['Giao dịch hôm nay', data.transactionCount], ['Căn còn nợ', data.debtorCount],
            ['Dư nợ', money(data.balance)], ['Quỹ đang mở', data.openFunds],
          ]} />
          <div className="management-actions">
            <Link className="primary" to="/khoan-phai-thu">Đến khoản phải thu</Link>
            <Link className="outline" to="/dong-gop">Đến đợt góp</Link>
          </div>
        </>}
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
        </Link>)}
      </div>
    </section>
  </>;
}

function AdminSummary({ data }) {
  const { residency, fees, monthly, recent } = data;
  return <>
    <MetricList entries={[
      ['Tổng căn', residency.apartments], ['Đang ở', residency.occupied], ['Còn trống', residency.vacant],
      ['Cần rà soát', residency.review], ['Nhân khẩu', residency.residents],
      ['Chờ xác minh', residency.pending], ['Quỹ đang mở', data.openFunds],
    ]} />
    <FeeSummary data={fees} />
    <h3>Tỷ lệ thu theo tháng</h3>
    {monthly.length ? <ul className="month-chart">{monthly.map(({ month, totals }) => <li key={month}>
      <span>{month}</span><progress aria-label={'Tỷ lệ thu tháng ' + month} max="100"
        value={Math.min(Number(totals.rate), 100)} /><span>{Number(totals.rate).toLocaleString('vi-VN')}%</span>
    </li>)}</ul> : <p>Chưa có kỳ thu.</p>}
    <h3>Giao dịch gần đây</h3>
    <PaymentTable items={recent} actions={(row) =>
      <Link className="outline" to={'/giao-dich?transaction=' + row.id}>Chi tiết</Link>} />
  </>;
}
