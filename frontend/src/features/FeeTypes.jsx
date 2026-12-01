import { useState } from 'react';
import FeeRates from './FeeRates';
import Management from '../components/Management';

const natures = [['MANDATORY', 'Bắt buộc'], ['VOLUNTARY', 'Tự nguyện']];
const code = { name: 'code', label: 'Mã loại phí', required: true, maxLength: 32 };
const nature = { name: 'nature', label: 'Tính chất', options: natures, defaultValue: 'MANDATORY' };
const statusOptions = [['true', 'Đang áp dụng'], ['false', 'Ngừng áp dụng']];
const active = { name: 'active', label: 'Trạng thái', options: statusOptions, parse: (value) => value === 'true' };
const columns = [
  ['Mã loại phí', (row) => row.code],
  ['Tên loại phí', (row) => row.name],
  ['Tính chất', (row) => natures.find(([value]) => value === row.nature)?.[1]],
  ['Trạng thái', (row) => row.active ? 'Đang áp dụng' : 'Ngừng áp dụng'],
];

function fields(row) {
  const name = { name: 'name', label: 'Tên loại phí', required: true, maxLength: 150 };
  return row.id ? [name, nature, active]
    : [code, name, nature];
}

export default function FeeTypes() {
  const [fee, setFee] = useState(null);
  return <>
    <Management title="Danh mục phí" description="Quản lý khoản phí bắt buộc và khoản đóng góp tự nguyện."
    endpoint="/fee-types" columns={columns} fields={fields}
    actions={(row) => row.nature === 'MANDATORY' && <button className="outline" onClick={() => setFee(row)}>Đơn giá</button>}
    filters={[
      { ...code, required: false },
      { ...nature, defaultValue: '', options: [['', 'Tất cả'], ...natures] },
      { ...active, options: [['', 'Tất cả'], ...statusOptions] },
    ]} />
    {fee && <FeeRates fee={fee} onClose={() => setFee(null)} />}
  </>;;
}
