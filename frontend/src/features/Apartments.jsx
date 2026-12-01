import Management from '../components/Management';

export const activeOptions = [['true', 'Đang hoạt động'], ['false', 'Ngừng hoạt động']];
export const parseBoolean = (value) => value === 'true';
const code = { name: 'code', label: 'Mã căn hộ', required: true, maxLength: 32 };
const floor = { name: 'floor', label: 'Tầng', type: 'number', required: true, parse: Number };
const active = { name: 'active', label: 'Trạng thái', options: activeOptions, defaultValue: 'true', parse: parseBoolean };
const adminColumns = [
  ['Mã căn', (row) => row.code],
  ['Tầng', (row) => row.floor],
  ['Diện tích (m²)', (row) => row.areaM2],
  ['Trạng thái', (row) => row.active ? 'Đang hoạt động' : 'Ngừng hoạt động'],
];

function fields(row) {
  const base = [code, floor, { name: 'areaM2', label: 'Diện tích (m²)', type: 'number', min: '0.01', step: '0.01', required: true }, active];
  return row.id ? base : [...base,
    { name: 'label', errorKey: 'household.label', label: 'Tên hộ (nếu có)', maxLength: 150 },
    { name: 'startedOn', errorKey: 'household.startedOn', label: 'Ngày bắt đầu của hộ', type: 'date' }];
}

function payload({ label, startedOn, ...apartment }) {
  if (label || startedOn) return { ...apartment, household: { label, startedOn: startedOn || null } };
  return apartment;
}

export default function Apartments({ isAdmin }) {
  const publicColumns = [adminColumns[0]];
  const filters = [{ ...code, required: false }];
  if (isAdmin) filters.push({ ...floor, required: false },
    { ...active, defaultValue: '', options: [['', 'Tất cả'], ...activeOptions] });
  return <Management title="Căn hộ" description={isAdmin ? 'Quản lý diện tích, tình trạng và hộ đang liên kết.' : 'Tra cứu mã căn hộ.'}
    endpoint="/apartments" columns={isAdmin ? adminColumns : publicColumns}
    filters={filters} fields={fields} payload={payload} readOnly={!isAdmin}
    detail={isAdmin ? [...adminColumns, ['Hộ liên kết', (row) => row.household?.label],
      ['Ngày bắt đầu', (row) => row.household?.startedOn]] : publicColumns} />;
}
