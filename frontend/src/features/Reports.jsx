import { useState } from 'react';
import { Link } from 'react-router-dom';
import useApiData from '../api/useApiData';
import { FeeSummary, money, ResidencySummary } from './FinancialSummary';
import { Pagination } from './Transactions';

const tabs = [
  ['FEES', 'Thu phí', 'fees'], ['CAMPAIGNS', 'Quyên góp', 'campaigns'], ['RESIDENCY', 'Cư trú', 'residency'],
];

export default function Reports() {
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
      <a className="outline" href={'/api/v1/reports/export?' + new URLSearchParams({ kind, ...scope })}>Xuất CSV</a>
    </div>
    <div className="management-actions" aria-label="Loại báo cáo">{tabs.map(([key, label]) =>
      <button key={key} className={key === kind ? 'primary' : 'outline'} aria-pressed={key === kind}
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
    {error ? <p className="notice" role="alert">{error}</p> : !data ? <p role="status">Đang tải báo cáo…</p> :
      kind === 'FEES' ? <FeeReport data={data} change={setPage} /> :
        kind === 'CAMPAIGNS' ? <CampaignReport rows={data} /> : <ResidencySummary data={data} />}
  </section>;
}

function FeeReport({ data, change }) {
  return <>
    <p>Tổng hợp theo kỳ của khoản phải thu.</p>
    <FeeSummary data={data.totals} />
    {data.detail.items.length ? <div className="table-scroll"><table>
      <thead><tr>{['Kỳ', 'Căn', 'Loại phí', 'Phải thu', 'Đã thu', 'Còn lại', 'Đối chiếu']
        .map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{data.detail.items.map((row) => <tr key={row.id}>
        <td>{row.month}</td><td>{row.apartmentCode}</td><td>{row.feeName}</td>
        <td>{money(row.amount)}</td><td>{money(row.paid)}</td><td>{money(row.balance)}</td>
        <td><Link className="outline" to={'/khoan-phai-thu?' + new URLSearchParams({ apartmentCode: row.apartmentCode, month: row.month })}>
          Xem khoản phải thu
        </Link></td>
      </tr>)}</tbody>
    </table></div> : <p>Không tìm thấy khoản phải thu.</p>}
    <Pagination result={data.detail} change={change} />
  </>;
}

function CampaignReport({ rows }) {
  return rows.length ? <div className="table-scroll"><table>
    <thead><tr>{['Quỹ', 'Mục tiêu', 'Đã nhận', 'Số lượt', 'Trạng thái', 'Ngày kết thúc']
      .map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td>{row.title}</td><td>{money(row.target)}</td><td>{money(row.received)}</td>
      <td>{row.transactions}</td><td>{row.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}</td><td>{row.endOn ?? '—'}</td>
    </tr>)}</tbody>
  </table></div> : <p>Chưa có quỹ.</p>;
}
