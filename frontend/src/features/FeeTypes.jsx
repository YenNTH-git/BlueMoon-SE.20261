import { useState } from 'react';
import FeeRates, { formatFeePrice } from './FeeRates';
import Management from '../components/Management';
import { StatusBadge } from '../components/Surface';

const natures = [['MANDATORY', 'Bắt buộc'], ['VOLUNTARY', 'Tự nguyện']];
const search = { name: 'search', label: 'Tên hoặc mã loại phí', maxLength: 150 };
const nature = { name: 'nature', label: 'Tính chất', options: natures, defaultValue: 'MANDATORY' };
const statusOptions = [['true', 'Đang áp dụng'], ['false', 'Ngừng áp dụng']];
const active = { name: 'active', label: 'Trạng thái', options: statusOptions, parse: (value) => value === 'true' };
const formulas = [['AREA', 'Theo diện tích căn'], ['FLAT', 'Cố định mỗi căn'], ['UNCONFIGURED', 'Chưa cấu hình']];
const calculationType = { name: 'calculationType', label: 'Công thức tính', options: formulas, required: true };
const reservedFormulas = {
  PARKING_CAR: 'Theo số ô tô của hộ', PARKING_MOTORBIKE: 'Theo số xe máy của hộ',
  UTILITY_MANUAL: 'Nhập theo thông báo',
};
const formulaLabel = (row) => reservedFormulas[row.calculationType]
  ?? formulas.find(([key]) => key === row.calculationType)?.[1];
const columns = [
  ['Mã loại phí', (row) => row.code],
  ['Tên loại phí', (row) => row.name],
  ['Đơn vị', (row) => row.unit],
  ['Công thức', formulaLabel],
  ['Giá hiện hành', (row) => formatFeePrice(row.unitPrice), 'numeric'],
  ['Tháng hiệu lực', (row) => row.effectiveMonth, 'identifier'],
  ['Trạng thái', (row) => <StatusBadge tone={row.active ? 'success' : 'neutral'}>
    {row.active ? 'Đang áp dụng' : 'Ngừng áp dụng'}</StatusBadge>],
];
const detail = [...columns, ['Mô tả', (row) => row.description],
  ['Tính chất', (row) => natures.find(([value]) => value === row.nature)?.[1]]];

function fields(row) {
  const name = { name: 'name', label: 'Tên loại phí', required: true, maxLength: 150 };
  const description = { name: 'description', label: 'Mô tả', required: !row.id, maxLength: 500 };
  const unit = { name: 'unit', label: 'Đơn vị', required: !row.id, maxLength: 40 };
  if (row.id) {
    return [name, description, unit, ...(
      row.nature === 'MANDATORY' && row.calculationType === 'UNCONFIGURED' ? [calculationType] : []
    ), active];
  }
  return [name, description, unit, { ...calculationType, options: [['', 'Chọn công thức'], ...formulas] },
    { name: 'effectiveMonth', label: 'Tháng hiệu lực đầu tiên', type: 'month', required: true },
    { name: 'unitPrice', label: 'Đơn giá ban đầu (₫)', type: 'number', min: '0', step: '1', required: true }];
}

export default function FeeTypes() {
  const [fee, setFee] = useState(null);
  if (fee) return <FeeRates fee={fee} onClose={() => setFee(null)} />;
  return <Management title="Danh mục phí" description="Quản lý loại phí, công thức và giá theo tháng hiệu lực."
    endpoint="/fee-types" columns={columns} detail={detail} fields={fields}
    canEdit={(row) => row.calculationType !== 'UTILITY_MANUAL'}
    actions={(row) => row.nature === 'MANDATORY' && row.calculationType !== 'UTILITY_MANUAL'
      && <button className="outline" onClick={() => setFee(row)}>Đơn giá</button>}
    filters={[
      search,
      { ...nature, defaultValue: '', options: [['', 'Tất cả'], ...natures] },
      { ...active, options: [['', 'Tất cả'], ...statusOptions] },
    ]} />;
}
