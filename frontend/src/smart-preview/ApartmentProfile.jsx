import { Link, useParams, useSearchParams } from 'react-router-dom';
import useApiData from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import { FeeSummary, MetricList, money } from '../features/FinancialSummary';
import { PaymentTable } from '../features/Transactions';

const tabs = [['overview', 'Tổng quan'], ['residents', 'Hộ gia đình và nhân khẩu', true],
  ['fees', 'Khoản phí và công nợ'], ['history', 'Lịch sử giao dịch'], ['residency', 'Biến động cư trú', true]];
const occupancy = { OCCUPIED: 'Đang ở', VACANT: 'Còn trống', REVIEW: 'Cần rà soát' };

function SimpleTable({ label, headings, rows }) {
  if (!rows.length) return <EmptyState>Chưa có dữ liệu {label.toLocaleLowerCase('vi-VN')}.</EmptyState>;
  return <TableRegion label={label}><table>
    <thead><tr>{headings.map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
    <tbody>{rows.map(([id, ...cells]) => <tr key={id}>
      {cells.map((cell, index) => <td key={headings[index]}>{cell ?? '—'}</td>)}
    </tr>)}</tbody>
  </table></TableRegion>;
}

export default function ApartmentProfile({ isAdmin }) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, error } = useApiData('/apartments/' + encodeURIComponent(id));
  const visibleTabs = tabs.filter(([, , adminOnly]) => !adminOnly || isAdmin);
  const tab = visibleTabs.find(([key]) => key === params.get('tab'))?.[0] ?? 'overview';
  const chargeLink = (charge) => '/khoan-phai-thu?' + new URLSearchParams({ apartmentCode: data.code,
    ...(charge && { chargeId: charge.id, month: charge.month }) });
  return <>
    <section className="panel management">
      <Link to="/can-ho">Về danh sách căn hộ</Link>
      <div className="management-head smart-action-row"><h1>{data ? 'Hồ sơ căn ' + data.code : 'Hồ sơ căn hộ'}</h1>
        {data && <StatusBadge tone={data.status === 'REVIEW' ? 'warning' : 'info'}>{occupancy[data.status]}</StatusBadge>}
      </div>
      {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải hồ sơ căn…</LoadingState> : <>
        <p>Tòa {data.tower} · Tầng {data.floor} · {data.areaM2} m²</p>
        <FeeSummary data={data.summary} />
        <div className="management-actions">
          <Link className="primary" to={chargeLink()}>{isAdmin ? 'Xem khoản phải thu' : 'Đến màn thu phí'}</Link>
        </div>
      </>}
    </section>
    {data && <>
      <nav className="management-actions residency-tabs" aria-label="Mục hồ sơ căn">
        {visibleTabs.map(([key, label]) => <button key={key} aria-pressed={tab === key}
          className={tab === key ? 'primary' : 'outline'} onClick={() => setParams(key === 'overview' ? {} : { tab: key })}>{label}</button>)}
      </nav>
      <section className="panel management" aria-labelledby="apartment-tab-title">
        <h2 id="apartment-tab-title">{visibleTabs.find(([key]) => key === tab)[1]}</h2>
        {tab === 'overview' && <MetricList entries={[
          ['Hộ hiện hành', data.householdLabel ?? 'Chưa có hộ'], ['Chủ hộ', data.headName ?? 'Chưa xác định'],
          ['Số nhân khẩu', data.residentCount], ['Tình trạng cư trú', data.household ? 'Có hộ hiện hành' : 'Chưa có hộ hiện hành'],
        ]} />}
        {tab === 'residents' && <>
          {data.household?.relationshipReview && <p className="notice" role="status">Chủ hộ đã thay đổi. Cần rà soát lại quan hệ của các thành viên.</p>}
          <SimpleTable label="Nhân khẩu" headings={['Họ tên', 'Năm sinh', 'Quan hệ với chủ hộ', 'Tình trạng', 'Ngày chuyển đến']}
            rows={data.residents.map((row) => [row.id, row.role === 'HEAD' ? <strong>{row.fullName}</strong> : row.fullName,
              row.birthYear, row.relationship ?? 'Chưa xác định', row.currentStatus === 'ARRIVAL' ? 'Đang cư trú' : 'Cần rà soát', row.arrivedOn])} />
          <Link to={'/nhan-khau?' + new URLSearchParams({ tab: 'households', apartmentCode: data.code })}>Quản lý hộ gia đình</Link>
        </>}
        {tab === 'fees' && <SimpleTable label="Công nợ" headings={['Kỳ', 'Khoản phí', 'Phải thu', 'Đã thu', 'Còn lại', 'Thao tác']}
          rows={data.charges.map((row) => [row.id, row.month, row.feeName, money(row.amount), money(row.paid),
            money(row.balance), <Link to={chargeLink(row)}>Xem khoản thu</Link>])} />}
        {tab === 'history' && <PaymentTable items={data.receipts}
          actions={(row) => <Link to={'/giao-dich?' + new URLSearchParams({ transaction: row.id })}>Chi tiết</Link>} />}
        {tab === 'residency' && <SimpleTable label="Biến động" headings={['Nhân khẩu', 'Biến động', 'Ngày']}
          rows={data.events.map((row) => [row.id, row.fullName, row.type, row.date])} />}
      </section>
    </>}
  </>;
}
