import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Building2, Database, RefreshCw, Server } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import useApiData from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../components/Surface';
import { modules } from '../modules';
import { FeeSummary, MetricList, money } from './FinancialSummary';
import { PaymentTable } from './Transactions';
import './overview.css';

const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const chartRate = (rate) => Math.max(0, Math.min(Number(rate), 100));

export default function Overview({ isAdmin, preview = false }) {
  const [month, setMonth] = useState('');
  const [params, setParams] = useSearchParams();
  const selectedMonth = preview ? params.get('month') : month;
  const { data, error } = useApiData('/dashboard' + (selectedMonth && isAdmin ?
    '?' + new URLSearchParams({ month: selectedMonth }) : ''));

  return <div className="overview">
    <header className="overview-hero">
      <div className="overview-hero-copy">
        <p className="overview-role">{isAdmin ? 'Ban quản trị chung cư' : 'Thủ quỹ'}</p>
        <h1>Tổng quan BlueMoon</h1>
        <p>{isAdmin ? 'Theo dõi tình hình cư trú, thu phí và đóng góp của chung cư.' :
          'Theo dõi số thu trong ngày, công nợ và các đợt đóng góp đang mở.'}</p>
      </div>
      <div className="overview-orbit" aria-hidden="true"><span /><i /></div>
    </header>
    {preview && isAdmin && data && <section className="panel management" aria-label="Việc cần xử lý">
      <div className="management-head">
        <h2>Việc cần xử lý</h2>
        <Link className="outline" to="/tai-khoan?status=PENDING">Yêu cầu thủ quỹ chờ duyệt ({data.pendingCashiers})</Link>
      </div>
      <MetricList entries={[['Tổng số tòa nhà', data.towers], ['Căn cần rà soát trong phạm vi', data.residency.review]]} />
    </section>}
    {isAdmin ? <section className="dashboard-section" aria-labelledby="fee-summary">
      <div className="management-head dashboard-fee-head">
        <h2 id="fee-summary">Tình hình thu phí</h2>
        <label className="field">Kỳ thu
          <input type="month" value={selectedMonth || data?.month || ''} onChange={(event) => {
            const value = event.target.value;
            if (preview) setParams(value ? { month: value } : {}, { replace: true });
            else setMonth(value);
          }} />
        </label>
      </div>
      {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải số liệu…</LoadingState> :
        <CollectionSummary fees={data.fees} monthly={data.monthly} month={data.month} />}
    </section> : error ? <ErrorState>{error}</ErrorState> : !data ?
      <LoadingState>Đang tải số liệu…</LoadingState> : <CashierSummary data={data} />}
    {preview && isAdmin && data?.byTower && <section className="panel management" aria-labelledby="tower-collection">
      <h2 id="tower-collection">Thu phí theo tòa</h2>
      <ul className="month-chart">{data.byTower.map((row) => <li key={row.id}>
        <span>{row.name}</span>
        <span className="month-track" aria-hidden="true"><span style={{ width: chartRate(row.rate) + '%' }} /></span>
        <strong>{percent.format(row.rate)}%</strong>
      </li>)}</ul>
    </section>}
    <section aria-labelledby="module-title">
      <h2 id="module-title">Phân hệ quản lý</h2>
      <ul className="module-grid">
        {modules.filter((item) => !item.adminOnly || isAdmin).map((item) => <li key={item.path}>
          <Link className="panel module-card" to={item.path}>
            <span className="module-card-top" aria-hidden="true">
              <span className="overview-icon"><item.icon size={21} /></span>
              <ArrowUpRight className="module-arrow" size={17} />
            </span>
            <h3>{item.label}</h3>
            <p>{item.detail}</p>
          </Link>
        </li>)}
      </ul>
    </section>
    <div className={isAdmin && data ? 'dashboard-operations' : undefined}>
      {isAdmin && data && <ResidencyPanel residency={data.residency} openFunds={data.openFunds} />}
      {preview ? <section className="panel management"><h2>Trạng thái preview</h2>
        <p>Đang sử dụng dữ liệu mô phỏng trong trình duyệt.</p></section> : <SystemStatus />}
    </div>
    {(isAdmin || preview) && data?.recent && <section className="panel management" aria-labelledby="recent-transactions">
      <div className="management-head"><h2 id="recent-transactions">Giao dịch gần đây</h2><Link to="/giao-dich">Xem giao dịch</Link></div>
      <PaymentTable items={data.recent} actions={(row) =>
        <Link className="outline" to={'/giao-dich?transaction=' + row.id}>Chi tiết</Link>} />
    </section>}
  </div>;
}

function CashierSummary({ data }) {
  return <section className="dashboard-section" aria-labelledby="cashier-summary">
    {data.scope && <section aria-labelledby="cashier-scope">
      <h2 id="cashier-scope">Tổng công nợ trong phạm vi</h2>
      <FeeSummary data={data.scope} variant="dashboard" />
      <MetricList entries={[['Căn còn nợ', data.debtorCount], ['Quỹ đang mở', data.openFunds]]} />
    </section>}
    <h2 id="cashier-summary">{data.scope ? 'Giao dịch của bạn hôm nay' : 'Tình hình thu tiền hôm nay'}</h2>
    <MetricList variant="dashboard" entries={[
      ['Phí thu hôm nay', money(data.feeToday)], ['Tiền góp hôm nay', money(data.contributionToday)],
      ['Giao dịch hôm nay', data.transactionCount],
      ...(!data.scope ? [['Căn còn nợ', data.debtorCount], ['Dư nợ', money(data.balance)], ['Quỹ đang mở', data.openFunds]] : []),
    ]} />
    <div className="management-actions">
      {data.scope && <Link className="outline" to="/can-ho">Tra cứu căn hộ</Link>}
      <Link className="primary" to="/khoan-phai-thu">Đến khoản phải thu</Link>
      <Link className="outline" to="/dong-gop">Đến đợt góp</Link>
      {data.scope && <Link className="outline" to="/giao-dich">Giao dịch và in phiếu</Link>}
    </div>
  </section>;
}

function CollectionSummary({ fees, monthly, month }) {
  const rate = chartRate(fees.rate);
  return <>
    <FeeSummary data={fees} variant="dashboard" />
    <div className="dashboard-charts">
      <section className="panel management" aria-labelledby="collection-trend">
        <h2 id="collection-trend">Tỷ lệ thu theo tháng</h2>
        {monthly.length ? <ul className="month-chart">{monthly.map(({ month: trendMonth, totals }) => <li key={trendMonth}
          aria-current={trendMonth === month ? 'true' : undefined}>
          <time dateTime={trendMonth}>{trendMonth}</time>
          <span className="month-track" aria-hidden="true"><span style={{ width: chartRate(totals.rate) + '%' }} /></span>
          <strong>{percent.format(totals.rate)}%</strong>
        </li>)}</ul> : <EmptyState>Chưa có kỳ thu.</EmptyState>}
      </section>
      <section className="panel management" aria-labelledby="collection-breakdown">
        <h2 id="collection-breakdown">Cơ cấu thu phí</h2>
        {Number(fees.amount) > 0 ? <div className="collection-breakdown">
          <div className="collection-donut" style={{ '--collection-rate': rate + '%' }} aria-hidden="true">
            <span>{percent.format(fees.rate)}%</span>
          </div>
          <dl className="collection-legend">
            <div><dt>Đã thu</dt><dd>{money(fees.paid)}</dd></div>
            <div><dt>Còn lại</dt><dd>{money(fees.balance)}</dd></div>
          </dl>
        </div> : <EmptyState>Chưa có khoản phải thu trong kỳ.</EmptyState>}
      </section>
    </div>
  </>;
}

function ResidencyPanel({ residency, openFunds }) {
  return <section className="panel management" aria-labelledby="residency-summary">
    <div className="section-heading">
      <span className="overview-icon"><Building2 size={20} aria-hidden="true" /></span>
      <h2 id="residency-summary">Cư trú và quỹ</h2>
    </div>
    <MetricList variant="residency" entries={[
      ['Tổng căn', residency.apartments], ['Đang ở', residency.occupied], ['Còn trống', residency.vacant],
      ['Cần rà soát', residency.review], ['Nhân khẩu', residency.residents],
      ['Chờ xác minh', residency.pending], ['Quỹ đang mở', openFunds],
    ]} />
  </section>;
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
      <div className="section-heading"><span className="overview-icon"><Activity size={20} aria-hidden="true" /></span><h2 id="system-title">Trạng thái hệ thống</h2></div>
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
