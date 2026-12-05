import { useState } from 'react';
import Management from '../components/Management';
import { api, sessionAction } from '../api/client';
import { formatFeePrice } from './FeeRates';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const amount = (value) => currency.format(BigInt(value));
const fields = () => [
  { name: 'month', label: 'Tháng của kỳ', type: 'month', required: true },
];
const periodColumns = [
  ['Tháng', (row) => row.month],
  ['Trạng thái', (row) => row.status === 'DRAFT' ? 'Đang thu' : 'Đã chốt'],
  ['Tổng phải thu', (row) => amount(row.total)],
  ['Đã thu', (row) => amount(row.paid)],
  ['Còn phải thu', (row) => amount(row.balance)],
  ['Tỷ lệ thu', (row) => String(row.collectionRate).replace('.', ',') + '%'],
  ['Phát sinh', (row) => row.warnings && <details>
    <summary>Xem khoản bị bỏ qua</summary>
    <ul>{row.warnings.split('\n').map((warning, index) => <li key={index}>{warning}</li>)}</ul>
  </details>],
];
const chargeColumns = [
  ['Căn hộ', (row) => row.apartmentCode], ['Hộ gia đình', (row) => row.householdLabel],
  ['Loại phí', (row) => row.feeName], ['Số lượng', (row) => row.quantity],
  ['Đơn giá', (row) => formatFeePrice(row.unitPrice)], ['Số tiền', (row) => amount(row.amount)],
  ['Đã thu', (row) => amount(row.paid)], ['Còn phải thu', (row) => amount(row.balance)],
];

export default function BillingPeriods() {
  const [period, setPeriod] = useState(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  async function change(action) {
    const finalize = action === 'finalize';
    if (!window.confirm(finalize ? 'Chốt kỳ? Sau khi chốt, kỳ chỉ tiếp tục nhận các khoản nợ đã phát sinh.' : 'Phát sinh thêm các khoản còn thiếu của kỳ?')) return;
    setBusy(true);
    try {
      const updated = await sessionAction('/billing-periods/' + period.id + '/' + action, { revision: period.revision });
      setPeriod(updated);
      setVersion((value) => value + 1);
      setMessage({ text: finalize ? 'Đã chốt kỳ thu.' : 'Đã kiểm tra và phát sinh các khoản còn thiếu.' });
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

  async function showPeriod(id) {
    setBusy(true);
    setNotice(null);
    setMessage(null);
    try {
      setPeriod(await api('/billing-periods/' + id));
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Management key={'periods-' + version} title="Kỳ thu" description="Lập và chốt khoản phí bắt buộc theo tháng."
      endpoint="/billing-periods" fields={fields} columns={periodColumns} createOnly
      actions={(row) => <button className="outline" disabled={busy} onClick={() => showPeriod(row.id)}>Xem khoản thu</button>} />
    {message && <p className="notice" role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {period && <>
      {period.status === 'DRAFT' && <div className="management-actions">
        <button className="outline" disabled={busy} onClick={() => change('regenerate')}>Phát sinh khoản còn thiếu</button>
        <button className="primary" disabled={busy} onClick={() => change('finalize')}>Chốt kỳ</button>
      </div>}
      <Management key={period.id + '-' + period.revision} title={'Khoản thu tháng ' + period.month}
        description={'Tổng phải thu ' + amount(period.total)}
        endpoint={'/billing-periods/' + period.id + '/charges'} readOnly columns={chargeColumns}
        actions={period.status === 'FINALIZED' ? (row) => <button className="outline" disabled={busy}
          onClick={() => showNotice(row.householdId)}>Thông báo thu</button> : undefined} />
    </>}
    {notice && <section className="panel management billing-notice">
      <h2>Thông báo thu tháng {notice.period}</h2>
      <p>{notice.items[0].householdLabel} · Căn {notice.items[0].apartmentCode}</p>
      <ul>{notice.items.map((row) => <li key={row.id}>{row.feeName} · {amount(row.amount)}</li>)}</ul>
      <p><strong>Tổng cần đóng {amount(notice.total)}</strong></p>
      <div className="management-actions no-print">
        <button className="primary" onClick={() => window.print()}>In thông báo</button>
        <button className="outline" onClick={() => setNotice(null)}>Đóng</button>
      </div>
    </section>}
  </>;
}
