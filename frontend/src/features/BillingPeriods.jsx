import { useState } from 'react';
import Management from '../components/Management';
import { api, sessionAction } from '../api/client';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const amount = (value) => currency.format(BigInt(value));
const fields = () => [
  { name: 'month', label: 'Tháng của kỳ', type: 'month', required: true },
  { name: 'dueOn', label: 'Hạn nộp', type: 'date', required: true },
];
const periodColumns = [
  ['Tháng', (row) => row.month], ['Hạn nộp', (row) => row.dueOn],
  ['Trạng thái', (row) => row.status === 'DRAFT' ? 'Nháp' : 'Đã chốt'],
  ['Tổng phải thu', (row) => amount(row.total)],
];
const chargeColumns = [
  ['Căn hộ', (row) => row.apartmentCode], ['Hộ gia đình', (row) => row.householdLabel],
  ['Loại phí', (row) => row.feeName], ['Diện tích (m²)', (row) => row.areaM2],
  ['Đơn giá (₫/m²)', (row) => row.unitPrice], ['Số tiền', (row) => amount(row.amount)],
];

const finalizedColumns = [...chargeColumns, ['Đã thu', (row) => amount(row.paid)],
  ['Còn phải thu', (row) => amount(row.balance)]];

export default function BillingPeriods() {
  const [period, setPeriod] = useState(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  async function change(action) {
    const finalize = action === 'finalize';
    if (!window.confirm(finalize ? 'Chốt bản xem trước này?' : 'Lập lại khoản phải thu của kỳ nháp?')) return;
    setBusy(true);
    try {
      const updated = await sessionAction('/billing-periods/' + period.id + '/' + action, { revision: period.revision });
      setPeriod(updated);
      setVersion((value) => value + 1);
      setMessage({ text: finalize ? 'Đã chốt kỳ thu.' : 'Đã lập lại danh sách.' });
    } catch (error) {
      setMessage({ error: true, text: error.message });
      setPeriod(null);
      setVersion((value) => value + 1);
    } finally {
      setBusy(false);
    }
  }

  async function showNotice(householdId) {
    setBusy(true);
    setNotice(null);
    try {
      setNotice(await api('/billing-periods/' + period.id + '/notices/' + householdId));
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Management key={'periods-' + version} title="Kỳ thu" description="Lập và chốt khoản phí bắt buộc theo tháng."
      endpoint="/billing-periods" fields={fields} columns={periodColumns} createOnly
      actions={(row) => <button className="outline" disabled={busy} onClick={() => { setPeriod(row); setNotice(null); setMessage(null); }}>Xem khoản thu</button>} />
    {message && <p className="notice" role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {period && <>
      {period.status === 'DRAFT' && <div className="management-actions">
        <button className="outline" disabled={busy} onClick={() => change('regenerate')}>Lập lại bản nháp</button>
        <button className="primary" disabled={busy} onClick={() => change('finalize')}>Chốt kỳ</button>
      </div>}
      <Management key={period.id + '-' + period.revision} title={'Khoản thu tháng ' + period.month}
        description={'Tổng phải thu ' + amount(period.total)}
        endpoint={'/billing-periods/' + period.id + '/charges'} readOnly columns={period.status === 'FINALIZED' ? finalizedColumns : chargeColumns}
        actions={period.status === 'FINALIZED' ? (row) => <button className="outline" disabled={busy}
          onClick={() => showNotice(row.householdId)}>Thông báo thu</button> : undefined} />
    </>}
    {notice && <section className="panel management billing-notice">
      <h2>Thông báo thu tháng {notice.period}</h2>
      <p>{notice.items[0].householdLabel} · Căn {notice.items[0].apartmentCode}</p>
      <p>Hạn nộp {notice.dueOn}</p>
      <ul>{notice.items.map((row) => <li key={row.id}>{row.feeName} · {amount(row.amount)}</li>)}</ul>
      <p><strong>Tổng cần đóng {amount(notice.total)}</strong></p>
      <div className="management-actions no-print">
        <button className="primary" onClick={() => window.print()}>In thông báo</button>
        <button className="outline" onClick={() => setNotice(null)}>Đóng</button>
      </div>
    </section>}
  </>;
}
