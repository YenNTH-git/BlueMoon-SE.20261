import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePaymentRecovery } from './PaymentRecovery';
import { ErrorState, StatusBadge } from '../components/Surface';

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export const formatMoney = (value) => value == null ? '—' : money.format(BigInt(value));
export const paymentMethods = { CASH: 'Tiền mặt', TRANSFER: 'Chuyển khoản' };

export default function PaymentForm({ endpoint, subject, headName, balance, apartmentCode, householdLabel, context, onCancel, onSaved }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState('');
  const inputForm = useRef(null);
  const reviewHeading = useRef(null);
  const recovery = usePaymentRecovery();
  const retry = review != null && recovery.pending === review.key;
  useEffect(() => {
    if (review) reviewHeading.current?.focus();
  }, [review]);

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
    <form ref={inputForm} className="management-form" hidden={review !== null} onSubmit={prepare}>
      <div className="management-fields">
        <label>Người nộp<input name="payerName" defaultValue={headName ?? ''} maxLength={150} required /></label>
        <label>Số tiền thực nhận (₫)<input name="amount" inputMode="numeric" pattern="[0-9]{1,18}" required /></label>
        <label>Phương thức<select name="method" defaultValue="CASH">
          {Object.entries(paymentMethods).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </select></label>
        <label>Ghi chú hoặc tham chiếu<input name="note" maxLength={500} /></label>
      </div>
      <div className="management-actions">
        {balance != null && BigInt(balance) > 0n && <button className="outline" type="button" onClick={() => {
          const amount = inputForm.current.elements.namedItem('amount');
          amount.value = String(balance);
          amount.focus();
          setError('');
        }}>Thu toàn bộ số còn lại</button>}
        <button className="primary">Xem lại</button>
        <button type="button" className="outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
    {review && <div className="management-form payment-review">
      <div className="management-head">
        <h3 ref={reviewHeading} tabIndex={-1}>Xác nhận đã thực nhận</h3>
        <p role="status"><StatusBadge tone={retry ? 'warning' : 'info'}>
          {recovery.processing ? 'Đang xử lý…' : retry ? 'Chưa xác định kết quả' : 'Chưa gửi'}
        </StatusBadge></p>
      </div>
      <p>Căn {apartmentCode} · {householdLabel ?? 'Chưa có tên hộ'} · {subject}</p>
      <dl className="payment-facts">
        <div><dt>Số tiền thực nhận</dt><dd className="payment-amount">{formatMoney(review.input.amount)}</dd></div>
        {balance != null && <div><dt>Còn phải thu</dt><dd>{formatMoney(balance)}</dd></div>}
        <div><dt>Người nộp</dt><dd>{review.input.payerName}</dd></div>
        <div><dt>Phương thức</dt><dd>{paymentMethods[review.input.method]}</dd></div>
        {review.input.note && <div><dt>Ghi chú</dt><dd>{review.input.note}</dd></div>}
      </dl>
      <div className="management-actions">
        <button className="primary" disabled={recovery.processing} onClick={record}>
          {recovery.processing ? 'Đang ghi nhận…' : retry ? 'Gửi lại cùng mã' : 'Xác nhận ghi thu'}
        </button>
        <button className="outline" disabled={recovery.processing || retry} onClick={() => {
          setReview(null);
          setError('');
          requestAnimationFrame(() => inputForm.current?.elements.namedItem('amount')?.focus());
        }}>Quay lại</button>
      </div>
      {retry && <p className="operation-key">Mã thao tác <code>{review.key}</code></p>}
    </div>}
    {error && <ErrorState>{error}</ErrorState>}
  </>;
}

export function PaymentResult({ payment, label = 'In phiếu thu' }) {
  return <div className="management-actions">
    <p className="success" role="status">Đã ghi nhận {formatMoney(payment.amount)} · {payment.shortCode || payment.receiptCode}</p>
    <Link className="outline" to={'/giao-dich?receipt=' + payment.id}>{label}</Link>
  </div>;
}
