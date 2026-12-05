import { useState } from 'react';
import FeeRates, { formatFeePrice } from './FeeRates';
import Management from '../components/Management';

const natures = [['MANDATORY', 'Bắt buộc'], ['VOLUNTARY', 'Tự nguyện']];
const code = { name: 'code', label: 'Mã loại phí', maxLength: 32 };
const nature = { name: 'nature', label: 'Tính chất', options: natures, defaultValue: 'MANDATORY' };
const statusOptions = [['true', 'Đang áp dụng'], ['false', 'Ngừng áp dụng']];
const active = { name: 'active', label: 'Trạng thái', options: statusOptions, parse: (value) => value === 'true' };
const formulas = [['AREA', 'Theo diện tích căn'], ['FLAT', 'Cố định mỗi căn'], ['UNCONFIGURED', 'Chưa cấu hình']];
const calculationType = { name: 'calculationType', label: 'Công thức tính', options: formulas, required: true };
const formulaLabel = (row) => formulas.find(([key]) => key === row.calculationType)?.[1];
const columns = [
  ['Mã loại phí', (row) => row.code],
  ['Tên loại phí', (row) => row.name],
  ['Đơn vị', (row) => row.unit],
  ['Giá hiện hành', (row) => formatFeePrice(row.unitPrice)],
  ['Tháng hiệu lực', (row) => row.effectiveMonth],
  ['Trạng thái', (row) => row.active ? 'Đang áp dụng' : 'Ngừng áp dụng'],
];
const detail = [...columns, ['Mô tả', (row) => row.description],
  ['Tính chất', (row) => natures.find(([value]) => value === row.nature)?.[1]], ['Công thức', formulaLabel]];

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
    actions={(row) => row.nature === 'MANDATORY' && <button className="outline" onClick={() => setFee(row)}>Đơn giá</button>}
    filters={[
      { ...code, required: false },
      { ...nature, defaultValue: '', options: [['', 'Tất cả'], ...natures] },
      { ...active, options: [['', 'Tất cả'], ...statusOptions] },
    ]} />;
}
