import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import PaymentForm, { PaymentResult } from './PaymentForm';
import { ErrorState } from '../components/Surface';

export default function ContributionForm({ campaign, onClose, onSaved }) {
  const [apartment, setApartment] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus(); }, [apartment, receipt]);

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

  return <section className="panel management payment-panel" aria-labelledby="contribution-title">
    <h2 id="contribution-title" ref={heading} tabIndex={-1}>Ghi nhận đóng góp · {campaign.title}</h2>
    {apartment && !receipt && <p className="page-context">{apartment.apartmentCode} · {apartment.householdLabel}</p>}
    {receipt ? <PaymentResult payment={receipt} label="In phiếu đóng góp" />
      : apartment ? <PaymentForm endpoint="/payments" subject={campaign.title} apartmentCode={apartment.apartmentCode}
        householdLabel={apartment.householdLabel}
        context={{ campaignId: campaign.id, apartmentId: apartment.apartmentId }} headName={apartment.headName}
        onCancel={() => setApartment(null)} onSaved={saved} />
      : <form className="management-filters" onSubmit={findApartment}>
        <label>Mã căn hộ<input name="code" required maxLength={32} disabled={busy} /></label>
        <button className="primary" disabled={busy}>{busy ? 'Đang tìm…' : 'Tìm căn'}</button>
      </form>}
    {error && <ErrorState>{error}</ErrorState>}
    {(!apartment || receipt) && <button className="outline" disabled={busy} onClick={onClose}>Đóng</button>}
  </section>;
}
