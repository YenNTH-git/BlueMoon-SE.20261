import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Management from '../components/Management';
import ContributionForm from './ContributionForm';
import { formatMoney, paymentMethods } from './PaymentForm';
import { sessionAction } from '../api/client';
import { ErrorState, StatusBadge } from '../components/Surface';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const number = new Intl.NumberFormat('vi-VN');
function formatPercent(value) {
  if (value == null) return null;
  const [whole, fraction = ''] = String(value).split('.');
  const decimals = fraction.replace(/0+$/, '');
  return number.format(BigInt(whole)) + (decimals ? ',' + decimals : '') + '%';
}
const columns = [
  ['Tên quỹ', (row) => row.title], ['Đã nhận', (row) => formatMoney(row.received), 'numeric'],
  ['Trạng thái', (row) => <StatusBadge tone={row.status === 'OPEN' ? 'success' : 'neutral'}>
    {row.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}</StatusBadge>],
  ['Mục đích', (row) => row.purpose],
  ['Ngày tạo', (row) => row.createdAt ? date.format(new Date(row.createdAt)) : null],
  ['Ngày kết thúc', (row) => row.endOn, 'identifier'], ['Mục tiêu', (row) => formatMoney(row.target), 'numeric'],
  ['Còn thiếu', (row) => formatMoney(row.remaining), 'numeric'],
  ['Tỷ lệ', (row) => formatPercent(row.percent), 'numeric'],
];
const historyColumns = [
  ['Mã giao dịch', (row) => <Link to={'/giao-dich?transaction=' + row.id}>{row.shortCode || row.receiptCode}</Link>],
  ['Căn', (row) => row.apartmentCode, 'identifier'], ['Người nộp', (row) => row.payerName],
  ['Số tiền', (row) => formatMoney(row.amount), 'numeric'], ['Phương thức', (row) => paymentMethods[row.method]],
  ['Thời điểm', (row) => date.format(new Date(row.receivedAt))], ['Người ghi nhận', (row) => row.operator],
  ['Trạng thái', (row) => row.reversed ? 'Đã đảo (lịch sử)' : 'Đã thu'],
];
const fields = () => [
  { name: 'title', label: 'Tên quỹ', required: true, maxLength: 150 },
  { name: 'purpose', label: 'Mục đích', required: true, maxLength: 500 },
  { name: 'target', label: 'Mục tiêu (₫)', required: true, pattern: '[0-9]{1,18}' },
  { name: 'endOn', label: 'Ngày kết thúc', type: 'date', required: true },
];

export default function Campaigns({ isAdmin }) {
  const [campaign, setCampaign] = useState(null);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [closed, setClosed] = useState(false);
  const contributionTrigger = useRef(null);

  async function close(row) {
    if (!window.confirm('Xác nhận đóng quỹ ' + row.title + '? Quỹ đã đóng sẽ không mở lại.')) return;
    setBusy(true);
    setError('');
    setClosed(false);
    try {
      await sessionAction('/campaigns/' + row.id + '/close');
      setDetails(null);
      setClosed(true);
      setVersion((value) => value + 1);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    {error && <ErrorState>{error}</ErrorState>}
    {closed && <p className="success" role="status">Đã đóng quỹ đóng góp.</p>}
    {campaign && <ContributionForm key={campaign.id} campaign={campaign}
      onSaved={() => setVersion((value) => value + 1)} onClose={() => {
        setCampaign(null);
        requestAnimationFrame(() => contributionTrigger.current?.focus());
      }} />}
    <Management refreshKey={version} title="Đóng góp" description="Theo dõi quỹ và các khoản đóng góp tự nguyện."
      endpoint="/campaigns" columns={columns} fields={fields} createOnly readOnly={!isAdmin} actionIndex={2}
      actions={(row) => <>
        <button className="outline" disabled={!!campaign} onClick={() => setDetails(row)}>Chi tiết</button>
        {row.status === 'OPEN' && isAdmin && <button className="outline" disabled={busy}
          onClick={() => close(row)}>Đóng quỹ</button>}
        {!isAdmin && !!row.collectible && <button className="primary" disabled={!!campaign}
          onClick={(event) => { contributionTrigger.current = event.currentTarget; setCampaign(row); setDetails(null); }}>Ghi tiền góp</button>}
      </>} />
    {details && <section className="panel management campaign-detail">
      <h2>{details.title}</h2>
      <dl className="payment-facts">{columns.slice(1).map(([label, read]) =>
        <div key={label}><dt>{label}</dt><dd>{read(details) ?? '—'}</dd></div>)}</dl>
      {details.status === 'OPEN' && !details.collectible &&
        <p className="notice">Quỹ cũ thiếu dữ liệu bắt buộc để ghi nhận góp.</p>}
      {details.closedAt && <p>Thời điểm đóng {date.format(new Date(details.closedAt))}</p>}
      <button className="outline" onClick={() => setDetails(null)}>Đóng chi tiết</button>
      <Management title="Lịch sử đóng góp" heading="h3" description={details.title}
        endpoint={'/campaigns/' + details.id + '/payments'} columns={historyColumns} readOnly />
    </section>}
  </>;
}
