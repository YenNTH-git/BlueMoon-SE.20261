import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Management from '../components/Management';
import { api } from '../api/client';
import ChargeHistory from './ChargeHistory';
import PaymentForm, { formatMoney, PaymentResult } from './PaymentForm';
import UtilityChargeForm from './UtilityChargeForm';
import { StatusBadge } from '../components/Surface';

const states = [['', 'Tất cả'], ['UNPAID', 'Chưa thu'], ['PARTIAL', 'Thu một phần'], ['PAID', 'Đã thanh toán']];
const columns = [
  ['Căn', (row) => row.apartmentCode, 'identifier'], ['Còn lại', (row) => formatMoney(row.balance), 'numeric'],
  ['Trạng thái', (row) => {
    const label = states.find(([key]) => key === row.paymentStatus)?.[1];
    return label && <StatusBadge tone={{ PARTIAL: 'warning', PAID: 'success' }[row.paymentStatus]}>{label}</StatusBadge>;
  }],
  ['Hộ chịu phí', (row) => row.householdLabel], ['Chủ hộ', (row) => row.headName], ['Tháng', (row) => row.month, 'identifier'],
  ['Loại phí', (row) => row.feeName], ['Phải thu', (row) => formatMoney(row.amount), 'numeric'], ['Đã thu', (row) => formatMoney(row.paid), 'numeric'],
];

export default function MandatoryCollections({ isAdmin, preview = false }) {
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState(null);
  const [history, setHistory] = useState(null);
  const [payment, setPayment] = useState(null);
  const [version, setVersion] = useState(0);
  const [fees, setFees] = useState([]);
  const [error, setError] = useState('');
  const [utilityOpen, setUtilityOpen] = useState(false);
  const [utilitySaved, setUtilitySaved] = useState(null);
  const utilityTrigger = useRef(null);
  const paymentHeading = useRef(null);
  const paymentTrigger = useRef(null);

  useEffect(() => {
    if (selected) paymentHeading.current?.focus();
  }, [selected]);

  useEffect(() => {
    const controller = new AbortController();
    api('/charges/fee-options', { signal: controller.signal }).then(setFees)
      .catch((problem) => { if (problem.name !== 'AbortError') setError(problem.message); });
    return () => controller.abort();
  }, [version]);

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
    {utilitySaved && <p className="success" role="status">
      Đã thêm {utilitySaved.feeName.toLowerCase()} cho căn {utilitySaved.apartmentCode} kỳ {utilitySaved.month}.
    </p>}
    {selected && <section className="panel management payment-panel" aria-labelledby="payment-title">
      <p className="page-context">Ghi nhận thu phí</p>
      <h2 id="payment-title" ref={paymentHeading} tabIndex={-1}>{selected.apartmentCode} · {selected.feeName} · {selected.month}</h2>
      <dl className="collection-summary">
        <div><dt>Phải thu</dt><dd>{formatMoney(selected.amount)}</dd></div>
        <div><dt>Đã thu</dt><dd>{formatMoney(selected.paid)}</dd></div>
        <div><dt>Còn lại</dt><dd>{formatMoney(selected.balance)}</dd></div>
      </dl>
      <PaymentForm key={selected.id} endpoint={'/charges/' + selected.id + '/payments'} headName={selected.headName}
        apartmentCode={selected.apartmentCode} householdLabel={selected.householdLabel}
        subject={selected.feeName + ' · ' + selected.month} balance={selected.balance}
        onCancel={() => {
          setSelected(null);
          requestAnimationFrame(() => paymentTrigger.current?.focus());
        }} onSaved={saved} />
    </section>}
    <Management key={params.toString()} refreshKey={version} initialQuery={initialQuery} title="Khoản phải thu"
      headerAction={!isAdmin && !preview && <button ref={utilityTrigger} className="primary"
        disabled={utilityOpen || !!selected} onClick={() => {
          setHistory(null); setPayment(null); setUtilitySaved(null); setUtilityOpen(true);
        }}>Thêm khoản thu hộ</button>}
      description={params.get("householdId") ? "Đang lọc công nợ theo hộ được chọn." : "Tra cứu công nợ theo căn, tháng và loại phí."}
      fixedQuery={params.get("householdId") ? { householdId: params.get("householdId") } : {}} endpoint="/charges" readOnly columns={columns} actionIndex={2}
      filters={[{ name: 'apartmentCode', label: 'Mã căn' }, { name: 'month', label: 'Tháng', type: 'month' },
        { name: 'feeTypeId', label: 'Loại phí', options: [['', 'Tất cả'], ...feeOptions] },
        { name: 'paymentStatus', label: 'Trạng thái', options: states }]}
      renderSummary={(result) => result.summary && <dl className="collection-summary" aria-label="Tổng theo bộ lọc">
        <div><dt>Tổng phải thu</dt><dd>{formatMoney(result.summary.amount)}</dd></div>
        <div><dt>Đã thu</dt><dd>{formatMoney(result.summary.paid)}</dd></div>
        <div><dt>Còn phải thu</dt><dd>{formatMoney(result.summary.balance)}</dd></div>
      </dl>}
      actions={(row) => <>
        {preview && row.apartmentId && <Link className="outline" to={'/can-ho/' + row.apartmentId + '?tab=fees'}>Hồ sơ căn</Link>}
        <button className="outline" disabled={!!selected || utilityOpen} onClick={() => setHistory(row)}>Chi tiết khoản</button>
        {!isAdmin && row.paymentStatus !== 'PAID' &&
          <button className="primary" disabled={!!selected || utilityOpen} onClick={(event) => {
            paymentTrigger.current = event.currentTarget;
            setSelected(row); setHistory(null); setPayment(null);
          }}>Thu tiền</button>}
      </>}>
      {utilityOpen && <UtilityChargeForm defaults={initialQuery} onCancel={() => {
        setUtilityOpen(false);
        requestAnimationFrame(() => utilityTrigger.current?.focus());
      }} onSaved={(charge) => {
        setUtilityOpen(false);
        setUtilitySaved(charge);
        setParams({ apartmentCode: charge.apartmentCode, month: charge.month });
        setVersion((value) => value + 1);
        requestAnimationFrame(() => utilityTrigger.current?.focus());
      }} />}
    </Management>
    {history && <ChargeHistory key={history.id} charge={history} onClose={() => setHistory(null)} />}
  </>;
}
