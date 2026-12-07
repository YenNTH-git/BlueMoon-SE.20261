import { useState } from 'react';
import { api } from '../api/client';
import PaymentForm, { PaymentResult } from './PaymentForm';

export default function ContributionForm({ campaign, onClose, onSaved }) {
  const [apartment, setApartment] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function findApartment(event) {
    event.preventDefault();
    const apartmentCode = new FormData(event.currentTarget).get('code').trim();
    setBusy(true);
    setError('');
    try {
      setApartment(await api('/contribution-household?' + new URLSearchParams({ apartmentCode })));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function saved(payment) {
    setReceipt(payment);
    onSaved();
  }

  return <section className="panel management">
    <h2>Ghi nhận đóng góp · {campaign.title}</h2>
    {receipt ? <PaymentResult payment={receipt} label="In phiếu đóng góp" />
      : apartment ? <PaymentForm endpoint="/payments" subject={campaign.title} apartmentCode={apartment.apartmentCode}
        householdLabel={apartment.householdLabel}
        context={{ campaignId: campaign.id, apartmentId: apartment.apartmentId }} headName={apartment.headName}
        onCancel={() => setApartment(null)} onSaved={saved} />
      : <form className="management-filters" onSubmit={findApartment}>
        <label>Mã căn hộ<input name="code" required maxLength={32} disabled={busy} /></label>
        <button className="outline" disabled={busy}>Tìm căn</button>
      </form>}
    {error && <p className="notice" role="alert">{error}</p>}
    {(!apartment || receipt) && <button className="outline" disabled={busy} onClick={onClose}>Đóng</button>}
  </section>;
}
