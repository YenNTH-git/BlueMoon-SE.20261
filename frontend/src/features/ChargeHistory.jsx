import Management from '../components/Management';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const columns = [
  ['Mã giao dịch', (row) => row.receiptCode],
  ['Thời điểm thu', (row) => date.format(new Date(row.receivedAt))],
  ['Người ghi nhận', (row) => row.operator],
  ['Số tiền', (row) => money.format(BigInt(row.amount))],
  ['Trạng thái', (row) => row.reversed ? 'Đã đảo' : 'Có hiệu lực'],
];

export default function ChargeHistory({ charge, onClose }) {
  return <>
    <div className="management-actions">
      <button className="outline" onClick={onClose}>Đóng lịch sử</button>
    </div>
    <Management title={'Lịch sử thu · ' + charge.apartmentCode}
      description={charge.feeName + ' · ' + charge.month}
      endpoint={'/charges/' + charge.id + '/payments'} columns={columns} readOnly />
  </>;
}
