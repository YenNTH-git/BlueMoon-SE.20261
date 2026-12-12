import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileDown } from 'lucide-react';
import useApiData from '../api/useApiData';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import { FeeSummary, money, ResidencySummary } from './FinancialSummary';
import { Pagination } from './Transactions';
import CsvDownload from '../components/CsvDownload';

const tabs = [
  ['FEES', 'Thu phí', 'fees'], ['CAMPAIGNS', 'Quyên góp', 'campaigns'], ['RESIDENCY', 'Cư trú', 'residency'],
];

export default function Reports({ preview = false }) {
  const [kind, setKind] = useState('FEES');
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({});
  const selected = tabs.find(([key]) => key === kind);
  const scope = kind === 'FEES' ? filters : {};
  const { data, error } = useApiData('/reports/' + selected[2] + '?' + new URLSearchParams({ ...scope, page }));
  const { data: feeOptions } = useApiData(kind === 'FEES' ? '/charges/fee-options' : null);

  function search(event) {
    event.preventDefault();
    setFilters(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
    setPage(0);
  }

  return <section className="panel management">
    <div className="management-head">
      <h1>Báo cáo</h1>
      <CsvDownload preview={preview} path={'/reports/export?' + new URLSearchParams({ kind, ...scope })}>
        <FileDown size={17} aria-hidden="true" />Xuất CSV
      </CsvDownload>
    </div>
    <div className="management-actions view-selector" role="group" aria-label="Loại báo cáo">{tabs.map(([key, label]) =>
      <button key={key} className="outline" aria-pressed={key === kind}
        onClick={() => { setKind(key); setPage(0); }}>{label}</button>)}</div>
    {kind === 'FEES' && <form className="management-filters" onSubmit={search}>
      <label>Kỳ thu<input type="month" name="month" defaultValue={filters.month} /></label>
      <label>Mã căn<input name="apartmentCode" defaultValue={filters.apartmentCode} /></label>
      <label>Loại phí<select name="feeTypeId" defaultValue={filters.feeTypeId}>
        <option value="">Tất cả</option>
        {(feeOptions ?? []).map((fee) => <option value={fee.id} key={fee.id}>{fee.name}</option>)}
      </select></label>
      <button className="outline">Áp dụng</button>
    </form>}
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải báo cáo…</LoadingState> :
      kind === 'FEES' ? <FeeReport data={data} change={setPage} /> :
        kind === 'CAMPAIGNS' ? <CampaignReport rows={data} /> : <ResidencySummary data={data} />}
  </section>;
}

function FeeReport({ data, change }) {
  return <>
    <p>Tổng hợp theo kỳ của khoản phải thu.</p>
    <FeeSummary data={data.totals} />
    {data.detail.items.length ? <TableRegion label="Chi tiết báo cáo thu phí"><table>
      <thead><tr>{['Kỳ', 'Căn', 'Loại phí', 'Phải thu', 'Đã thu', 'Còn lại', 'Đối chiếu']
        .map((label, index) => <th key={label} scope="col" className={index >= 3 && index <= 5 ? 'numeric' : undefined}>{label}</th>)}</tr></thead>
      <tbody>{data.detail.items.map((row) => <tr key={row.id}>
        <td className="identifier">{row.month}</td><td className="identifier">{row.apartmentCode}</td><td>{row.feeName}</td>
        <td className="numeric">{money(row.amount)}</td><td className="numeric">{money(row.paid)}</td><td className="numeric">{money(row.balance)}</td>
        <td><Link className="outline" to={'/khoan-phai-thu?' + new URLSearchParams({ apartmentCode: row.apartmentCode, month: row.month })}>
          Xem khoản phải thu
        </Link></td>
      </tr>)}</tbody>
    </table></TableRegion> : <EmptyState>Không tìm thấy khoản phải thu.</EmptyState>}
    <Pagination result={data.detail} change={change} />
  </>;
}

function CampaignReport({ rows }) {
  return rows.length ? <TableRegion label="Báo cáo đóng góp"><table>
    <thead><tr>{['Quỹ', 'Mục tiêu', 'Đã nhận', 'Số lượt', 'Trạng thái', 'Ngày kết thúc']
      .map((label, index) => <th key={label} scope="col" className={index >= 1 && index <= 3 ? 'numeric' : undefined}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td>{row.title}</td><td className="numeric">{money(row.target)}</td><td className="numeric">{money(row.received)}</td>
      <td className="numeric">{row.transactions}</td><td><StatusBadge tone={row.status === 'OPEN' ? 'success' : 'neutral'}>
        {row.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}</StatusBadge></td><td>{row.endOn ?? '—'}</td>
    </tr>)}</tbody>
  </table></TableRegion> : <EmptyState>Chưa có quỹ.</EmptyState>;
}
