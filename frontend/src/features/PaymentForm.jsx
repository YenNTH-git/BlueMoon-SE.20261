import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePaymentRecovery } from './PaymentRecovery';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const formatMoney = (value) => value == null ? '—' : money.format(BigInt(value));
export const paymentMethods = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

export default function PaymentForm({ endpoint, subject, headName, balance, apartmentCode, householdLabel, context, onCancel, onSaved }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const recovery = usePaymentRecovery();
  const retry = review != null && recovery.pending === review.key;

  function prepare(event) {
    event.preventDefault();
    const details = Object.fromEntries(new FormData(event.currentTarget));
    if (!/^[0-9]{1,18}$/.test(details.amount)) {
      setError('Nhập số tiền nguyên dương tối đa 18 chữ số.');
      return;
    }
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
    setError('');
    try {
      const saved = await recovery.send(endpoint, review.key, review.input, retry);
      if (saved) onSaved(saved);
    } catch (problem) {
      setError(problem.message || 'Không thể lưu mã thao tác trên trình duyệt.');
    }
  }

  if (review && recovery.resolvedKey === review.key) {
    return <div className="management-actions">
      <button className="outline" onClick={onCancel}>Đóng biểu mẫu thu</button>
    </div>;
  }

  if (recovery.pending && !retry) {
    return <p role="status">Hãy xử lý mã đang chờ ở mục Phục hồi giao dịch trước khi tạo giao dịch mới.</p>;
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
      <p>Căn {apartmentCode} · {householdLabel ?? 'Chưa có tên hộ'} · {subject}</p>
      {balance != null && <p>Còn phải thu {formatMoney(balance)}</p>}
      <p role="status">{recovery.processing ? 'Đang xử lý…' : retry ? 'Chưa xác định kết quả' : 'Chưa gửi'}</p>
      <p>{review.input.payerName} · {formatMoney(review.input.amount)} · {paymentMethods[review.input.method]}</p>
      {review.input.note && <p>{review.input.note}</p>}
      <div className="management-actions">
        <button className="primary" disabled={recovery.processing} onClick={record}>
          {recovery.processing ? 'Đang ghi nhận…' : retry ? 'Gửi lại cùng mã' : 'Xác nhận ghi thu'}
        </button>
        <button className="outline" disabled={recovery.processing || retry} onClick={() => { setReview(null); setError(''); }}>Quay lại</button>
      </div>
      {retry && <p>Mã thao tác {review.key}</p>}
    </div>}
    {error && <p className="notice" role="alert">{error}</p>}
  </>;
}

export function PaymentResult({ payment, label = 'In phiếu thu' }) {
  return <div className="management-actions">
    <p className="success" role="status">Đã ghi nhận {formatMoney(payment.amount)} · {payment.shortCode || payment.receiptCode}</p>
    <Link className="outline" to={'/giao-dich?receipt=' + payment.id}>{label}</Link>
  </div>;
}
