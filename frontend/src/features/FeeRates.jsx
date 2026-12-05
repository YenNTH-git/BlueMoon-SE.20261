import { useState } from 'react';
import Management from '../components/Management';
import useApiData from '../api/useApiData';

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
const columns = [['Tháng hiệu lực', (row) => row.effectiveMonth], ['Đơn giá', (row) => formatFeePrice(row.unitPrice)],
  ['Lý do', (row) => row.reason], ['Trạng thái', (row) => states[row.status]]];

function RecentRates({ fee }) {
  const { data, error } = useApiData('/fee-types/' + fee.id + '/rates?size=3');
  return <section className="panel management">
    <h1>Đơn giá · {fee.name}</h1>
    <h2>Ba phiên bản gần nhất</h2>
    {error ? <p role="alert" className="notice">{error}</p>
      : !data ? <p role="status">Đang tải đơn giá…</p>
      : data.items.length ? <div className="table-scroll">
        <table>
          <thead><tr>{columns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{data.items.map((rate) => <tr key={rate.id}>
            {columns.map(([label, read]) => <td key={label}>{read(rate) ?? '—'}</td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p>Chưa có phiên bản giá.</p>}
  </section>;
}

export default function FeeRates({ fee, onClose }) {
  const [full, setFull] = useState(false);
  return <>
    <div className="management-actions">
      <button className="outline" onClick={onClose}>Về danh mục phí</button>
      <button className="outline" onClick={() => setFull(!full)}>
        {full ? 'Xem ba phiên bản gần nhất' : fee.active ? 'Xem tất cả và cập nhật giá' : 'Xem tất cả phiên bản'}
      </button>
    </div>
    {full ? <Management title={'Đơn giá · ' + fee.name} description="Các phiên bản giá theo tháng hiệu lực."
      endpoint={'/fee-types/' + fee.id + '/rates'} fields={fields} columns={columns} createOnly readOnly={!fee.active} />
      : <RecentRates fee={fee} />}
  </>;
}
