import { Link } from 'react-router-dom';
import Management from '../components/Management';
import { residentColumns } from './Households';

const statuses = [['OCCUPIED', 'Đang ở'], ['VACANT', 'Còn trống']];
const statusLabel = (status) => statuses.find(([key]) => key === status)?.[1] ?? 'Cần rà soát';
const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const columns = [
  ['Mã căn', (row) => row.code],
  ['Tòa', (row) => row.tower],
  ['Tầng', (row) => row.floor],
  ['Diện tích (m²)', (row) => row.areaM2],
  ['Chủ hộ', (row) => row.headName],
  ['Số người', (row) => row.residentCount],
  ['Trạng thái', (row) => statusLabel(row.status)],
];
const filters = [
  { name: 'search', label: 'Mã căn, chủ hộ hoặc tòa' },
  { name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ...statuses] },
];

function fields(row) {
  if (row.id) return [{ name: 'status', label: 'Trạng thái căn hộ', required: true,
    options: [['', 'Chọn trạng thái'], ...statuses] }];
  return [
    { name: 'code', label: 'Mã căn hộ (ví dụ A-1203)', required: true, maxLength: 32 },
    { name: 'areaM2', label: 'Diện tích (m²)', type: 'number', min: '20', step: '0.01', required: true },
  ];
}

function members(row) {
  if (!row.residents.length) return 'Căn hộ chưa có nhân khẩu.';
  const detailColumns = residentColumns.filter(([label]) => label !== 'Mã căn');
  return <div className="table-scroll">
    <table>
      <thead><tr>{detailColumns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{row.residents.map((resident) => <tr key={resident.id}>
        {detailColumns.map(([label, read]) => <td key={label}>{read(resident) ?? '—'}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export default function Apartments({ isAdmin }) {
  return <Management title="Căn hộ" description="Hồ sơ căn, nhân khẩu hiện hành và công nợ."
    endpoint="/apartments" columns={columns} filters={filters} fields={fields} readOnly={!isAdmin}
    detail={[...columns, ['Tổng công nợ theo căn', (row) => money.format(BigInt(row.balance))], ['Nhân khẩu', members], ...(isAdmin ? [['Lịch sử hộ', (row) =>
      <Link to={'/nhan-khau?' + new URLSearchParams({ tab: 'households', apartmentCode: row.code })}>Xem hộ gia đình</Link>]] : [])]} />;
}
