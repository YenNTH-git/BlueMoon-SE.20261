import Management from '../components/Management';

const fields = () => [
  { name: 'effectiveMonth', label: 'Tháng hiệu lực', type: 'month', required: true },
  { name: 'unitPrice', label: 'Đơn giá (₫/m²)', type: 'number', min: '0.0001', step: '0.0001', required: true },
];
const columns = [['Tháng hiệu lực', (row) => row.effectiveMonth], ['Đơn giá (₫/m²)', (row) => row.unitPrice]];

export default function FeeRates({ fee, onClose }) {
  return <>
    <button className="outline" onClick={onClose}>Ẩn đơn giá</button>
    <Management key={fee.id} title={'Đơn giá · ' + fee.name} description="Xem các mức giá theo tháng hiệu lực."
      endpoint={'/fee-types/' + fee.id + '/rates'} fields={fields} columns={columns} createOnly readOnly={!fee.active} />
  </>;
}
