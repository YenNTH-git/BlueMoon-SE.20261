import { useState } from 'react';
import { Link } from 'react-router-dom';
import Management from '../components/Management';
import ContributionForm from './ContributionForm';
import { formatMoney, paymentMethods } from './PaymentForm';
import { sessionAction } from '../api/client';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const number = new Intl.NumberFormat('vi-VN');
function formatPercent(value) {
  if (value == null) return null;
  const [whole, fraction = ''] = String(value).split('.');
  const decimals = fraction.replace(/0+$/, '');
  return number.format(BigInt(whole)) + (decimals ? ',' + decimals : '') + '%';
}
const columns = [
  ['Tên quỹ', (row) => row.title], ['Mục đích', (row) => row.purpose],
  ['Ngày tạo', (row) => row.createdAt ? date.format(new Date(row.createdAt)) : null],
  ['Ngày kết thúc', (row) => row.endOn], ['Mục tiêu', (row) => formatMoney(row.target)],
  ['Đã nhận', (row) => formatMoney(row.received)], ['Còn thiếu', (row) => formatMoney(row.remaining)],
  ['Tỷ lệ', (row) => formatPercent(row.percent)],
  ['Trạng thái', (row) => row.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'],
];
const historyColumns = [
  ['Mã giao dịch', (row) => <Link to={'/giao-dich?transaction=' + row.id}>{row.shortCode || row.receiptCode}</Link>],
  ['Căn', (row) => row.apartmentCode], ['Người nộp', (row) => row.payerName],
  ['Số tiền', (row) => formatMoney(row.amount)], ['Phương thức', (row) => paymentMethods[row.method]],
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
    {error && <p className="notice" role="alert">{error}</p>}
    {closed && <p className="success" role="status">Đã đóng quỹ đóng góp.</p>}
    <Management refreshKey={version} title="Đóng góp" description="Theo dõi quỹ và các khoản đóng góp tự nguyện."
      endpoint="/campaigns" columns={columns} fields={fields} createOnly readOnly={!isAdmin}
      actions={(row) => <>
        <button className="outline" disabled={!!campaign} onClick={() => setDetails(row)}>Chi tiết</button>
        {row.status === 'OPEN' && isAdmin && <button className="outline" disabled={busy}
          onClick={() => close(row)}>Đóng quỹ</button>}
        {!isAdmin && !!row.collectible && <button className="outline" disabled={!!campaign}
          onClick={() => { setCampaign(row); setDetails(null); }}>Ghi tiền góp</button>}
      </>} />
    {details && <section className="panel management">
      <h2>{details.title}</h2>
      <dl>{columns.slice(1).map(([label, read]) =>
        <div key={label}><dt>{label}</dt><dd>{read(details) ?? '—'}</dd></div>)}</dl>
      {details.status === 'OPEN' && !details.collectible &&
        <p className="notice">Quỹ cũ thiếu dữ liệu bắt buộc để ghi nhận góp.</p>}
      {details.closedAt && <p>Thời điểm đóng {date.format(new Date(details.closedAt))}</p>}
      <button className="outline" onClick={() => setDetails(null)}>Đóng chi tiết</button>
      <Management title="Lịch sử đóng góp" description={details.title}
        endpoint={'/campaigns/' + details.id + '/payments'} columns={historyColumns} readOnly />
    </section>}
    {campaign && <ContributionForm key={campaign.id} campaign={campaign}
      onSaved={() => setVersion((value) => value + 1)} onClose={() => setCampaign(null)} />}
  </>;
}
