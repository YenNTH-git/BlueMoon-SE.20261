import { Link } from 'react-router-dom';
import Management from '../components/Management';
import { StatusBadge, TableRegion } from '../components/Surface';
import { residentColumns } from './Households';

const statuses = [['OCCUPIED', 'Đang ở'], ['VACANT', 'Còn trống']];
const statusLabel = (status) => statuses.find(([key]) => key === status)?.[1] ?? 'Cần rà soát';
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const columns = [
  ['Mã căn', (row) => row.code, 'identifier'],
  ['Tòa', (row) => row.tower],
  ['Tầng', (row) => row.floor, 'numeric'],
  ['Diện tích (m²)', (row) => row.areaM2, 'numeric'],
  ['Chủ hộ', (row) => row.headName],
  ['Số người', (row) => row.residentCount, 'numeric'],
  ['Trạng thái', (row) => <StatusBadge tone={{ OCCUPIED: 'success', VACANT: 'neutral', REVIEW: 'warning' }[row.status] ?? 'warning'}>
    {statusLabel(row.status)}</StatusBadge>],
];
const filters = [
  { name: 'search', label: 'Mã căn hoặc chủ hộ' },
  { name: 'floor', label: 'Tầng', options: [['', 'Tất cả'], ...Array.from({ length: 30 }, (_, index) => [String(index + 1), String(index + 1)])] },
  { name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ...statuses] },
];

function fields(row) {
  if (row.id) return [{ name: 'status', label: 'Trạng thái căn hộ', required: true,
    options: [['', 'Chọn trạng thái'], ...statuses] }];
  return [
    { name: 'code', label: 'Mã căn hộ (ví dụ A-1203)', required: true, maxLength: 6 },
    { name: 'areaM2', label: 'Diện tích (m²)', type: 'number', min: '20', max: '450', step: '0.01', required: true },
  ];
}

function members(row) {
  if (!row.residents.length) return 'Căn hộ chưa có nhân khẩu.';
  const detailColumns = residentColumns.filter(([label]) => label !== 'Mã căn');
  return <TableRegion label="Nhân khẩu trong căn">
    <table>
      <thead><tr>{detailColumns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{row.residents.map((resident) => <tr key={resident.id}>
        {detailColumns.map(([label, read]) => <td key={label}>{read(resident) ?? '—'}</td>)}
      </tr>)}</tbody>
    </table>
  </TableRegion>;
}

export default function Apartments({ isAdmin, previewSession }) {
  const scopedFilters = previewSession ? [
    ...filters,
    { name: 'debt', label: 'Công nợ', options: [['', 'Tất cả'], ['due', 'Còn nợ'], ['clear', 'Không còn nợ']] },
    ...(isAdmin ? [{ name: 'residencyStatus', label: 'Tình trạng cư trú',
      options: [['', 'Tất cả'], ['ARRIVAL', 'Đang cư trú'], ['TEMP_ABSENCE', 'Tạm vắng'], ['TEMP_STAY', 'Tạm trú']] }] : []),
  ] : filters;
  return <Management title="Căn hộ" description="Tòa A · 30 tầng"
    endpoint="/apartments" columns={columns} filters={scopedFilters} fields={fields} readOnly={!isAdmin}
    actions={previewSession ? (row) => <Link className="outline" to={'/can-ho/' + row.id}>Hồ sơ căn hộ</Link> : undefined}
    detail={previewSession ? undefined : [...columns, ['Tổng công nợ theo căn', (row) => money.format(BigInt(row.balance))], ['Nhân khẩu', members], ...(isAdmin ? [['Lịch sử hộ', (row) =>
      <Link to={'/nhan-khau?' + new URLSearchParams({ tab: 'households', apartmentCode: row.code })}>Xem hộ gia đình</Link>]] : [])]} />;
}
