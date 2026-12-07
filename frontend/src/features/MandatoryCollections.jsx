import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Management from '../components/Management';
import { api } from '../api/client';
import ChargeHistory from './ChargeHistory';
import PaymentForm, { formatMoney, PaymentResult } from './PaymentForm';

const states = [['', 'Tất cả'], ['UNPAID', 'Chưa thu'], ['PARTIAL', 'Thu một phần'], ['PAID', 'Đã thanh toán']];
const columns = [
  ['Căn', (row) => row.apartmentCode], ['Hộ chịu phí', (row) => row.householdLabel], ['Chủ hộ', (row) => row.headName], ['Tháng', (row) => row.month],
  ['Loại phí', (row) => row.feeName], ['Phải thu', (row) => formatMoney(row.amount)],
  ['Đã thu', (row) => formatMoney(row.paid)], ['Còn lại', (row) => formatMoney(row.balance)],
  ['Trạng thái', (row) => states.find(([key]) => key === row.paymentStatus)?.[1]],
];

export default function MandatoryCollections({ isAdmin }) {
  const [params] = useSearchParams();
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [payment, setPayment] = useState(null);
  const [version, setVersion] = useState(0);
  const [fees, setFees] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    api('/charges/fee-options', { signal: controller.signal }).then(setFees)
      .catch((problem) => { if (problem.name !== 'AbortError') setError(problem.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const chargeId = params.get('chargeId');
    const controller = new AbortController();
    setHistory(null);
    if (chargeId) api('/charges/' + encodeURIComponent(chargeId), { signal: controller.signal }).then(setHistory)
      .catch((problem) => { if (problem.name !== 'AbortError') setError(problem.message); });
    return () => controller.abort();
  }, [params]);

  function saved(result) {
    setSelected(null);
    setPayment(result);
    setVersion((value) => value + 1);
  }

  const initialQuery = Object.fromEntries(['apartmentCode', 'month', 'feeTypeId', 'paymentStatus']
    .filter((name) => params.get(name)).map((name) => [name, params.get(name)]));
  const feeOptions = fees.map((fee) => [fee.id, fee.name]);
  if (initialQuery.feeTypeId && !fees.some((fee) => fee.id === initialQuery.feeTypeId)) {
    feeOptions.unshift([initialQuery.feeTypeId, 'Loại phí đã chọn']);
  }

  return <>
    {error && <p className="notice" role="alert">{error}</p>}
    {payment && <PaymentResult payment={payment} />}
    <Management key={params.toString()} refreshKey={version} initialQuery={initialQuery} title="Khoản phải thu"
      description={params.get("householdId") ? "Đang lọc công nợ theo hộ được chọn." : "Tra cứu công nợ theo căn, tháng và loại phí."}
      fixedQuery={params.get("householdId") ? { householdId: params.get("householdId") } : {}} endpoint="/charges" readOnly columns={columns}
      filters={[{ name: 'apartmentCode', label: 'Mã căn' }, { name: 'month', label: 'Tháng', type: 'month' },
        { name: 'feeTypeId', label: 'Loại phí', options: [['', 'Tất cả'], ...feeOptions] },
        { name: 'paymentStatus', label: 'Trạng thái', options: states }]}
      renderSummary={(result) => result.summary && <dl className="collection-summary" aria-label="Tổng theo bộ lọc">
        <div><dt>Tổng phải thu</dt><dd>{formatMoney(result.summary.amount)}</dd></div>
        <div><dt>Đã thu</dt><dd>{formatMoney(result.summary.paid)}</dd></div>
        <div><dt>Còn phải thu</dt><dd>{formatMoney(result.summary.balance)}</dd></div>
      </dl>}
      actions={(row) => <>
        <button className="outline" disabled={!!selected} onClick={() => setHistory(row)}>Chi tiết khoản</button>
        {!isAdmin && row.paymentStatus !== 'PAID' &&
          <button className="outline" disabled={!!selected} onClick={() => {
            setSelected(row); setHistory(null); setPayment(null);
          }}>Thu tiền</button>}
      </>} />
    {history && <ChargeHistory key={history.id} charge={history} onClose={() => setHistory(null)} />}
    {selected && <section className="panel management">
      <h2>{selected.apartmentCode} · {selected.feeName} · {selected.month}</h2>
      <p>Phải thu {formatMoney(selected.amount)} · Đã thu {formatMoney(selected.paid)} · Còn lại {formatMoney(selected.balance)}</p>
      <PaymentForm key={selected.id} endpoint={'/charges/' + selected.id + '/payments'} headName={selected.headName}
        apartmentCode={selected.apartmentCode} householdLabel={selected.householdLabel}
        subject={selected.feeName + ' · ' + selected.month} balance={selected.balance}
        onCancel={() => setSelected(null)} onSaved={saved} />
    </section>}
  </>;
}
