import { useState } from 'react';
import Management from '../components/Management';
import useApiData from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';

const fields = () => [
  { name: 'effectiveMonth', label: 'Tháng hiệu lực', type: 'month', required: true },
  { name: 'unitPrice', label: 'Đơn giá (₫)', type: 'number', min: '0', step: '1', required: true },
  { name: 'reason', label: 'Lý do cập nhật', required: true, maxLength: 500 },
];
const numbers = new Intl.NumberFormat('vi-VN');
const states = { CURRENT: 'Hiện hành', UPCOMING: 'Chờ áp dụng', EXPIRED: 'Hết hiệu lực' };
export function formatFeePrice(value) {
  if (value == null) return '—';
  const [integer, fractional = ''] = String(value).split('.');
  const fraction = fractional.replace(/0+$/, '');
  return numbers.format(BigInt(integer)) + (fraction ? ',' + fraction : '') + ' ₫';
}
const columns = [['Tháng hiệu lực', (row) => row.effectiveMonth, 'identifier'], ['Đơn giá', (row) => formatFeePrice(row.unitPrice), 'numeric'],
  ['Lý do', (row) => row.reason], ['Trạng thái', (row) => states[row.status] &&
    <StatusBadge tone={{ CURRENT: 'success', UPCOMING: 'info' }[row.status]}>{states[row.status]}</StatusBadge>]];

function RecentRates({ fee }) {
  const { data, error } = useApiData('/fee-types/' + fee.id + '/rates?size=3');
  return <section className="panel management">
    <h1>Đơn giá · {fee.name}</h1>
    <h2>Ba phiên bản gần nhất</h2>
    {error ? <ErrorState>{error}</ErrorState>
      : !data ? <LoadingState>Đang tải đơn giá…</LoadingState>
      : data.items.length ? <TableRegion label="Ba phiên bản đơn giá gần nhất">
        <table>
          <thead><tr>{columns.map(([label, , align]) => <th key={label} scope="col" className={align}>{label}</th>)}</tr></thead>
          <tbody>{data.items.map((rate) => <tr key={rate.id}>
            {columns.map(([label, read, align]) => <td key={label} className={align}>{read(rate) ?? '—'}</td>)}
          </tr>)}</tbody>
        </table>
      </TableRegion> : <EmptyState>Chưa có phiên bản giá.</EmptyState>}
  </section>;
}

export default function FeeRates({ fee, onClose }) {
  const [full, setFull] = useState(false);
  return <>
    <div className="management-actions subview-toolbar">
      <button className="outline" onClick={onClose}>Về danh mục phí</button>
      <button className="outline" onClick={() => setFull(!full)}>
        {full ? 'Xem ba phiên bản gần nhất' : fee.active ? 'Xem tất cả và cập nhật giá' : 'Xem tất cả phiên bản'}
      </button>
    </div>
    {full ? <Management title={'Đơn giá · ' + fee.name}
      description="Đơn giá áp dụng theo tháng hiệu lực. Thay đổi đơn giá không làm đổi số tiền của kỳ đã chốt."
      endpoint={'/fee-types/' + fee.id + '/rates'} fields={fields} columns={columns} createOnly readOnly={!fee.active} />
      : <RecentRates fee={fee} />}
  </>;
}
