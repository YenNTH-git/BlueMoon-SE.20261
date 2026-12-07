import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Database, RefreshCw, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import useApiData from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../components/Surface';
import { modules } from '../modules';
import { FeeSummary, MetricList, money } from './FinancialSummary';
import { PaymentTable } from './Transactions';

const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export default function Overview({ isAdmin }) {
  const [month, setMonth] = useState('');
  const { data, error } = useApiData('/dashboard' + (month && isAdmin ? '?' + new URLSearchParams({ month }) : ''));

  return <div className="overview">
    <header className="page-heading">
      <div>
        <p className="page-context">{isAdmin ? 'Ban quản trị' : 'Thủ quỹ'}</p>
        <h1>Tổng quan BlueMoon</h1>
      </div>
      {isAdmin && <label className="field">Kỳ thu
        <input type="month" value={month || data?.month || ''} onChange={(event) => setMonth(event.target.value)} />
      </label>}
    </header>
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải số liệu…</LoadingState> :
      isAdmin ? <AdminSummary data={data} /> : <CashierSummary data={data} />}
    <section className="panel management" aria-labelledby="module-title">
      <h2 id="module-title">Phân hệ quản lý</h2>
      <ul className="module-links">
        {modules.filter((item) => !item.adminOnly || isAdmin).map((item) => <li key={item.path}>
          <Link to={item.path}><item.icon size={18} aria-hidden="true" />{item.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>
        </li>)}
      </ul>
    </section>
    <SystemStatus />
  </div>;
}

function CashierSummary({ data }) {
  return <section className="dashboard-section" aria-labelledby="cashier-summary">
    <h2 id="cashier-summary">Tình hình thu tiền hôm nay</h2>
    <MetricList variant="dashboard" entries={[
      ['Phí thu hôm nay', money(data.feeToday)], ['Tiền góp hôm nay', money(data.contributionToday)],
      ['Giao dịch hôm nay', data.transactionCount], ['Căn còn nợ', data.debtorCount],
      ['Dư nợ', money(data.balance)], ['Quỹ đang mở', data.openFunds],
    ]} />
    <div className="management-actions">
      <Link className="primary" to="/khoan-phai-thu">Đến khoản phải thu</Link>
      <Link className="outline" to="/dong-gop">Đến đợt góp</Link>
    </div>
  </section>;
}

function AdminSummary({ data }) {
  const { residency, fees, monthly, recent } = data;
  return <>
    <section className="dashboard-section" aria-labelledby="fee-summary">
      <h2 id="fee-summary">Tình hình thu phí</h2>
      <FeeSummary data={fees} variant="dashboard" />
    </section>
    <div className="dashboard-split">
      <section className="panel management" aria-labelledby="collection-trend">
        <h2 id="collection-trend">Tỷ lệ thu theo tháng</h2>
        {monthly.length ? <ul className="month-chart">{monthly.map(({ month, totals }) => <li key={month}>
          <span>{month}</span>
          <progress aria-label={'Tỷ lệ thu tháng ' + month} max="100"
            value={Math.max(0, Math.min(Number(totals.rate), 100))} />
          <strong>{percent.format(totals.rate)}%</strong>
        </li>)}</ul> : <EmptyState>Chưa có kỳ thu.</EmptyState>}
      </section>
      <section className="panel management" aria-labelledby="residency-summary">
        <h2 id="residency-summary">Cư trú và quỹ</h2>
        <MetricList variant="compact" entries={[
          ['Tổng căn', residency.apartments], ['Đang ở', residency.occupied], ['Còn trống', residency.vacant],
          ['Cần rà soát', residency.review], ['Nhân khẩu', residency.residents],
          ['Chờ xác minh', residency.pending], ['Quỹ đang mở', data.openFunds],
        ]} />
      </section>
    </div>
    <section className="panel management" aria-labelledby="recent-transactions">
      <div className="management-head"><h2 id="recent-transactions">Giao dịch gần đây</h2><Link to="/giao-dich">Xem giao dịch</Link></div>
      <PaymentTable items={recent} actions={(row) =>
        <Link className="outline" to={'/giao-dich?transaction=' + row.id}>Chi tiết</Link>} />
    </section>
  </>;
}

function SystemStatus() {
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

  const tone = { loading: 'neutral', ready: 'success', error: 'danger' }[check.state];
  return <section className="panel management system-status" aria-labelledby="system-title">
    <div className="management-head">
      <div className="section-heading"><Activity size={18} aria-hidden="true" /><h2 id="system-title">Trạng thái hệ thống</h2></div>
      <button className="outline" disabled={check.state === 'loading'} onClick={() => {
        setCheck({ state: 'loading' });
        setAttempt((value) => value + 1);
      }}><RefreshCw size={16} aria-hidden="true" /> Kiểm tra lại</button>
    </div>
    <div className="status-grid" aria-live="polite">
      <div><Server size={16} aria-hidden="true" /> Máy chủ API <StatusBadge tone={tone}>
        {{ loading: 'Đang kiểm tra', ready: 'Hoạt động', error: 'Chưa sẵn sàng' }[check.state]}
      </StatusBadge></div>
      <div><Database size={16} aria-hidden="true" /> Cơ sở dữ liệu <StatusBadge tone={tone}>
        {{ loading: 'Đang kiểm tra', ready: 'Đã kết nối', error: 'Chưa xác nhận' }[check.state]}
      </StatusBadge></div>
    </div>
    {check.state === 'error' && <ErrorState>{check.message}</ErrorState>}
    {check.time && <p className="checked">Lần kiểm tra gần nhất {check.time.toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>}
  </section>;
}
