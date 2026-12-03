import { useState } from 'react';
import { api, sessionAction } from '../api/client';

export default function ContributionForm({ campaign, onClose }) {
  const [code, setCode] = useState('');
  const [household, setHousehold] = useState(null);
  const [amount, setAmount] = useState('');
  const [pending, setPending] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function findHousehold(event) {
    event.preventDefault();
    setBusy(true);
    setHousehold(null);
    setError('');
    try {
      const query = new URLSearchParams({ apartmentCode: code.trim() });
      setHousehold(await api('/contribution-household?' + query));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function receive(event) {
    event.preventDefault();
    if (!pending && !window.confirm('Xác nhận đã nhận tiền đóng góp của hộ này?')) return;
    const request = pending ?? { operationId: crypto.randomUUID(), campaignId: campaign.id, householdId: household.id, amount };
    const { operationId, ...body } = request;
    setPending(request);
    setError('');
    setBusy(true);
    try {
      setReceipt(await sessionAction('/payments', body, 'POST', { 'Idempotency-Key': operationId }));
      setPending(null);
    } catch (problem) {
      if (problem.status >= 400 && problem.status < 500 && !pending) {
        setPending(null);
        setError(problem.message);
      } else {
        setError('Chưa xác nhận kết quả. Hãy gửi lại cùng mã thao tác. ' + problem.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel management">
    <h2>Ghi nhận đóng góp · {campaign.title}</h2>
    {receipt ? <p className="success" role="status">Đã ghi {new Intl.NumberFormat('vi-VN').format(BigInt(receipt.amount))} ₫ cho căn {household.apartmentCode}. Mã {receipt.receiptCode}.</p> : <>
      <form className="management-filters" onSubmit={findHousehold}>
        <label>Mã căn hộ<input required maxLength={32} value={code} disabled={busy || !!pending}
          onChange={(event) => { setCode(event.target.value); setHousehold(null); setError(''); }} /></label>
        <button className="outline" disabled={busy || !!pending}>Tìm hộ</button>
      </form>
      {household && <form className="management-form" onSubmit={receive}>
        <p>Hộ đang liên kết với căn <strong>{household.apartmentCode}</strong></p>
        <label>Số tiền thực nhận (₫)<input inputMode="numeric" pattern="[0-9]{1,18}" required
          value={amount} disabled={busy || !!pending} onChange={(event) => setAmount(event.target.value)} /></label>
        <button className="primary" disabled={busy}>{pending ? 'Gửi lại' : 'Ghi nhận đã thu'}</button>
        {pending && <p>Mã thao tác {pending.operationId}</p>}
      </form>}
    </>}
    {error && <p className="notice" role="alert">{error}</p>}
    <button className="outline" disabled={busy || !!pending} onClick={onClose}>Đóng</button>
  </section>;
}
