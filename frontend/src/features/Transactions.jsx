import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileDown } from 'lucide-react';
import useApiData from '../api/useApiData';
import { MetricList, money } from './FinancialSummary';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import CsvDownload from '../components/CsvDownload';

const received = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const methods = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

export function PaymentTable({ items, actions }) {
  if (!items.length) return <EmptyState>Chưa có giao dịch.</EmptyState>;
  return <TableRegion label="Danh sách giao dịch"><table>
    <thead><tr>
      <th scope="col">Mã GD</th><th scope="col">Căn</th><th scope="col" className="numeric">Số tiền</th>
      {actions && <th scope="col" className="action-cell">Thao tác</th>}
      {['Người nộp', 'Nội dung', 'Kỳ', 'Thời điểm', 'Phương thức', 'Người thu']
        .map((label) => <th key={label} scope="col">{label}</th>)}
    </tr></thead>
    <tbody>{items.map((row) => <tr key={row.id}>
      <td className="identifier">{row.shortCode || row.receiptCode}{row.reversed && <span className="transaction-flag"><StatusBadge>Đã đảo trước BRS</StatusBadge></span>}</td>
      <td className="identifier">{row.currentApartmentCode ?? row.apartmentCode ?? '—'}</td><td className="numeric">{money(row.amount)}</td>
      {actions && <td className="action-cell">{actions(row)}</td>}
      <td>{row.payerName ?? '—'}</td><td>{row.content ?? '—'}</td><td className="identifier">{row.month ?? '—'}</td>
      <td>{received.format(new Date(row.receivedAt))}</td><td>{methods[row.method] ?? '—'}</td>
      <td>{row.collector ?? '—'}</td>
    </tr>)}</tbody>
  </table></TableRegion>;
}

export function Pagination({ result, change }) {
  if (result.total <= result.size) return null;
  return <nav className="management-actions pagination" aria-label="Phân trang kết quả">
    <button className="outline" onClick={() => change(result.page - 1)} disabled={result.page === 0}>Trang trước</button>
    <span>Trang {result.page + 1} / {Math.ceil(result.total / result.size)}</span>
    <button className="outline" onClick={() => change(result.page + 1)}
      disabled={(result.page + 1) * result.size >= result.total}>Trang sau</button>
  </nav>;
}

function Receipt({ id, close, preview }) {
  const { data, error } = useApiData('/transactions/' + id + '/receipt');
  return <section className="management-form receipt-panel" aria-label="Phiếu thu">
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải phiếu thu…</LoadingState> :
      <article className="billing-notice receipt print-document">
        <p className="document-brand">BlueMoon · Quản lý chung cư</p>
        {preview && <p className="notice">Phiếu mẫu · Dữ liệu mô phỏng</p>}
        <h2>{data.reversed ? 'Bản lưu phiếu đã đảo' : data.chargeId ? 'Phiếu thu phí' : 'Phiếu thu đóng góp'}</h2>
        <dl>{[
          ['Mã giao dịch', data.shortCode || data.receiptCode], ['Ngày giờ', received.format(new Date(data.receivedAt))],
          ['Căn hộ', data.apartmentCode], ['Người nộp', data.payerName], ['Nội dung', data.content],
          ['Kỳ thu', data.month], ['Số tiền thực nhận', money(data.amount)], ['Phương thức', methods[data.method]],
          ['Thủ quỹ', data.collector], ['Ghi chú', data.note],
        ].filter(([label, value]) => value || label !== 'Kỳ thu').map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value ?? 'Chưa có thông tin'}</dd></div>)}</dl>
        {data.reversed && <p className="notice">Giao dịch đã đảo trong dữ liệu cũ. Bản lưu không xác nhận khoản thu còn hiệu lực.</p>}
        <div className="receipt-signatures"><span>Người nộp tiền</span><span>Thủ quỹ</span></div>
        <button className="primary no-print" onClick={() => window.print()}>In phiếu</button>
      </article>}
    <button className="outline" onClick={close}>Đóng phiếu</button>
  </section>;
}

function Detail({ id, isAdmin, close, showReceipt, preview }) {
  const [page, setPage] = useState(0);
  const { data, error } = useApiData(`/transactions/${id}?page=${page}`);
  return <section className="management-form" aria-label="Chi tiết giao dịch">
    <h2>Chi tiết giao dịch</h2>
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải chi tiết…</LoadingState> : <>
      <PaymentTable items={[data.payment]} />
      {data.payment.note && <p>Ghi chú {data.payment.note}</p>}
      {data.charge && <MetricList entries={[
        ['Phải thu', money(data.charge.amount)], ['Đã thu', money(data.charge.paid)], ['Dư nợ', money(data.charge.balance)],
      ]} />}
      <div className="management-actions">
        {!isAdmin && <button className="primary" onClick={() => showReceipt(data.payment.id)}>Xem và in phiếu</button>}
        {preview && data.payment.apartmentId && <Link className="outline" to={'/can-ho/' + data.payment.apartmentId + '?tab=history'}>
          Mở hồ sơ căn hộ
        </Link>}
        {data.charge && <Link className="outline" to={'/khoan-phai-thu?' + new URLSearchParams({
          apartmentCode: data.payment.currentApartmentCode ?? data.payment.apartmentCode, month: data.payment.month,
        })}>Xem khoản phải thu</Link>}
      </div>
      <h3>{data.charge ? 'Lịch sử của khoản phải thu' : 'Lịch sử cùng quỹ và căn hộ'}</h3>
      <PaymentTable items={data.history.items}
        actions={isAdmin ? undefined : (row) => <button className="outline" onClick={() => showReceipt(row.id)}>Xem phiếu</button>} />
      <Pagination result={data.history} change={setPage} />
    </>}
    <button className="outline" onClick={close}>Đóng chi tiết</button>
  </section>;
}

export default function Transactions({ isAdmin, preview = false }) {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(0);
  const apartmentCode = preview ? params.get('apartmentCode') : null;
  const query = { ...filters, ...(apartmentCode && { apartmentCode }) };
  const { data, error } = useApiData('/transactions?' + new URLSearchParams({ ...query, page }));
  const transaction = params.get('transaction');
  const receipt = isAdmin ? null : params.get('receipt');
  function search(event) {
    event.preventDefault();
    setFilters(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
    setPage(0);
  }
  function updateDetail(change) {
    const next = new URLSearchParams(params);
    for (const name of ['transaction', 'receipt']) {
      if (change[name]) next.set(name, change[name]);
      else next.delete(name);
    }
    setParams(next);
  }
  function showReceipt(id) {
    updateDetail({ transaction, receipt: id });
  }

  return <section className="panel management">
    <div className="management-head"><div><h1>Giao dịch thu</h1><p>Lịch sử thu phí và đóng góp.</p></div>
      <CsvDownload preview={preview} path={'/transactions/export?' + new URLSearchParams(query)}>
        <FileDown size={17} aria-hidden="true" />Xuất CSV theo bộ lọc
      </CsvDownload>
    </div>
    {receipt && <Receipt id={receipt} key={receipt} preview={preview} close={() => updateDetail({ transaction })} />}
    {transaction && <Detail id={transaction} key={transaction} preview={preview} isAdmin={isAdmin}
      showReceipt={showReceipt} close={() => updateDetail({})} />}
    <form className="management-filters" onSubmit={search}>
      <label>Mã GD, căn, người nộp hoặc nội dung<input name="search" maxLength={150} /></label>
      <label>Loại<select name="kind"><option value="">Tất cả</option><option value="FEE">Phí</option><option value="CONTRIBUTION">Góp</option></select></label>
      <label>Phương thức<select name="method"><option value="">Tất cả</option>{Object.entries(methods).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Từ ngày<input type="date" name="from" /></label><label>Đến ngày<input type="date" name="to" /></label>
      <button className="outline">Tìm kiếm</button>
    </form>
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải giao dịch…</LoadingState> : <>
      <PaymentTable items={data.items} actions={(row) => <button className="outline" onClick={() => updateDetail({ transaction: row.id })}>Chi tiết</button>} />
      <Pagination result={data} change={setPage} />
    </>}
  </section>;
}
