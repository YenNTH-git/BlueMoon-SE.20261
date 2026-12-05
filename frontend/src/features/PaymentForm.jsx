import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sessionAction } from '../api/client';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const formatMoney = (value) => value == null ? '—' : money.format(BigInt(value));
export const paymentMethods = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

export default function PaymentForm({ endpoint, subject, headName, balance, apartmentCode, context, onCancel, onSaved }) {
  const [review, setReview] = useState(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  function prepare(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    const amount = BigInt(details.amount);
    const payerName = details.payerName.trim();
    if (!payerName) {
      setError('Nhập tên người nộp.');
      return;
    }
    if (amount < 1n || (balance != null && amount > BigInt(balance))) {
      setError(balance == null ? 'Số tiền thực nhận phải lớn hơn 0.' : 'Số tiền thực nhận phải nằm trong số còn phải thu.');
      return;
    }
    setError('');
    setReview({ key: crypto.randomUUID(), input: { ...context, ...details, payerName, amount: amount.toString() } });
  }

  async function record() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const saved = await sessionAction(endpoint, review.input, 'POST', { 'Idempotency-Key': review.key });
      onSaved(saved);
    } catch (problem) {
      const definitive = !sent && problem.status >= 400 && problem.status < 500;
      setSent(!definitive);
      if (definitive) setReview(null);
      setError(definitive ? problem.message : 'Chưa xác nhận kết quả. Hãy gửi lại với cùng mã thao tác. ' + problem.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return <>
    <form className="management-form" hidden={review !== null} onSubmit={prepare}>
      <div className="management-fields">
        <label>Người nộp<input name="payerName" defaultValue={headName ?? ''} maxLength={150} required /></label>
        <label>Số tiền thực nhận (₫)<input name="amount" inputMode="numeric" pattern="[0-9]{1,18}" required /></label>
        <label>Phương thức<select name="method" defaultValue="CASH">
          {Object.entries(paymentMethods).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </select></label>
        <label>Ghi chú hoặc tham chiếu<input name="note" maxLength={500} /></label>
      </div>
      <div className="management-actions">
        <button className="primary">Xem lại</button>
        <button type="button" className="outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
    {review && <div className="management-form">
      <h3>Xác nhận đã thực nhận</h3>
      <p>{apartmentCode} · {subject}</p>
      <p>{review.input.payerName} · {formatMoney(review.input.amount)} · {paymentMethods[review.input.method]}</p>
      {review.input.note && <p>{review.input.note}</p>}
      <div className="management-actions">
        <button className="primary" disabled={busy} onClick={record}>
          {busy ? 'Đang ghi nhận…' : sent ? 'Gửi lại' : 'Xác nhận ghi thu'}
        </button>
        <button className="outline" disabled={busy || sent} onClick={() => { setReview(null); setError(''); }}>Quay lại</button>
      </div>
      {sent && <p>Mã thao tác {review.key}</p>}
    </div>}
    {error && <p className="notice" role="alert">{error}</p>}
  </>;
}

export function PaymentResult({ payment, label = 'In phiếu thu' }) {
  return <div className="management-actions">
    <p className="success" role="status">Đã ghi nhận {formatMoney(payment.amount)} · {payment.receiptCode}</p>
    <Link className="outline" to={'/giao-dich?receipt=' + payment.id}>{label}</Link>
  </div>;
}
