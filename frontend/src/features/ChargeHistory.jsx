import Management from '../components/Management';
import { Link } from 'react-router-dom';
import { formatMoney, paymentMethods } from './PaymentForm';
import { StatusBadge } from '../components/Surface';

const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const decimal = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 4 });
const columns = [
  ['Mã giao dịch', (row) => <Link to={'/giao-dich?transaction=' + row.id}>{row.shortCode || row.receiptCode}</Link>],
  ['Thời điểm thu', (row) => date.format(new Date(row.receivedAt))],
  ['Người ghi nhận', (row) => row.operator],
  ['Người nộp', (row) => row.payerName],
  ['Phương thức', (row) => paymentMethods[row.method]],
  ['Số tiền', (row) => formatMoney(row.amount), 'numeric'],
  ['Trạng thái', (row) => <StatusBadge tone={row.reversed ? 'neutral' : 'success'}>
    {row.reversed ? 'Đã đảo' : 'Có hiệu lực'}</StatusBadge>],
];

export default function ChargeHistory({ charge, onClose }) {
  return <section className="panel management">
    <h2>Chi tiết khoản · {charge.apartmentCode}</h2>
    <p>{charge.feeName} · {charge.month}</p>
    <dl className="collection-summary">
      <div><dt>Đơn giá đã lưu</dt><dd>{decimal.format(charge.unitPrice)} ₫</dd></div>
      <div><dt>Số lượng đã lưu</dt><dd>{decimal.format(charge.quantity)}</dd></div>
      <div><dt>Tổng phải thu</dt><dd>{formatMoney(charge.amount)}</dd></div>
      <div><dt>Đã thu</dt><dd>{formatMoney(charge.paid)}</dd></div>
      <div><dt>Còn phải thu</dt><dd>{formatMoney(charge.balance)}</dd></div>
    </dl>
    <div className="management-actions">
      <button className="outline" onClick={onClose}>Đóng chi tiết</button>
    </div>
    <Management title={'Lịch sử thu · ' + charge.apartmentCode} heading="h3"
      description={charge.feeName + ' · ' + charge.month}
      endpoint={'/charges/' + charge.id + '/payments'} columns={columns} readOnly />
  </section>;
}
