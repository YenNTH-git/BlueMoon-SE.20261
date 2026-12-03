import { useState } from 'react';
import Management from '../components/Management';
import { api } from '../api/client';
import ChargeHistory from './ChargeHistory';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const format = (value) => money.format(BigInt(value));
const states = [['', 'Tất cả'], ['UNPAID', 'Chưa thu'], ['PARTIAL', 'Thu một phần'], ['PAID', 'Đã thu đủ']];
const columns = [
  ['Căn', (row) => row.apartmentCode], ['Tháng', (row) => row.month], ['Loại phí', (row) => row.feeName],
  ['Phải thu', (row) => format(row.amount)], ['Đã thu', (row) => format(row.paid)],
  ['Còn lại', (row) => format(row.balance)], ['Trạng thái', (row) => states.find(([key]) => key === row.paymentStatus)?.[1]],
];

export default function MandatoryCollections({ isAdmin }) {
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [request, setRequest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [feedback, setFeedback] = useState(null);

  async function submit(event) {
    event.preventDefault();
    const operation = request ?? { key: crypto.randomUUID(), amount: new FormData(event.currentTarget).get('amount') };
    if (!request && !window.confirm('Xác nhận đã nhận khoản thanh toán này?')) return;
    setRequest(operation);
    setBusy(true);
    setFeedback(null);
    try {
      const csrf = await api('/auth/csrf');
      const saved = await api('/charges/' + selected.id + '/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': operation.key, [csrf.headerName]: csrf.token },
        body: JSON.stringify({ amount: operation.amount }),
      });
      setSelected(null);
      setRequest(null);
      setVersion((value) => value + 1);
      setFeedback({ text: 'Đã ghi nhận ' + format(saved.amount) + '. Mã ' + saved.receiptCode });
    } catch (problem) {
      const certainRejection = !request && problem.status >= 400 && problem.status < 500;
      if (certainRejection) setRequest(null);
      setFeedback({ error: true, text: certainRejection ? problem.message :
        'Chưa xác nhận kết quả. Hãy gửi lại cùng mã thao tác. ' + problem.message });
    } finally {
      setBusy(false);
    }
  }

  return <>
    {feedback && <p className="notice" role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
    <Management key={version} title="Tra cứu và ghi thu phí bắt buộc"
      description="Tìm khoản thu thuộc kỳ đã chốt." endpoint="/charges" readOnly columns={columns}
      filters={[{ name: 'apartmentCode', label: 'Mã căn' }, { name: 'month', label: 'Tháng', type: 'month' },
        { name: 'paymentStatus', label: 'Trạng thái', options: states }]}
      renderSummary={(result) => result.summary && <dl className="collection-summary" aria-label="Tổng theo bộ lọc">
        <div><dt>Tổng phải thu</dt><dd>{format(result.summary.amount)}</dd></div>
        <div><dt>Đã thu</dt><dd>{format(result.summary.paid)}</dd></div>
        <div><dt>Còn phải thu</dt><dd>{format(result.summary.balance)}</dd></div>
      </dl>}
      actions={(row) => <>
        <button className="outline" disabled={!!selected} onClick={() => setHistory(row)}>Lịch sử giao dịch</button>
        {!isAdmin && row.paymentStatus !== 'PAID' &&
          <button className="outline" disabled={!!selected} onClick={() => {
            setSelected(row); setHistory(null); setFeedback(null);
          }}>Ghi thu</button>}
      </>} />
    {history && <ChargeHistory key={history.id} charge={history} onClose={() => setHistory(null)} />}
    {selected && <section className="panel management">
      <h2>{selected.apartmentCode} · {selected.feeName}</h2>
      <p>Phải thu {format(selected.amount)} · Đã thu {format(selected.paid)} · Còn lại {format(selected.balance)}</p>
      <form className="management-form" onSubmit={submit}>
        <label>Số tiền thực nhận (₫)
          <input key={selected.id} name="amount" inputMode="numeric" pattern="[0-9]{1,18}" disabled={busy || !!request} required />
        </label>
        <div className="management-actions">
          <button className="primary" disabled={busy}>{request ? 'Gửi lại' : 'Ghi nhận'}</button>
          <button type="button" className="outline" disabled={busy || !!request} onClick={() => setSelected(null)}>Hủy</button>
        </div>
        {request && <p>Mã thao tác {request.key}</p>}
      </form>
    </section>}
  </>;
}
