import { useRef, useState } from 'react';
import Management from '../components/Management';
import { api, sessionAction } from '../api/client';
import { formatFeePrice } from './FeeRates';
import { formatMoney as amount } from './PaymentForm';
import { StatusBadge, TableRegion } from '../components/Surface';
import { MetricList } from './FinancialSummary';
import CsvDownload from '../components/CsvDownload';

const fields = () => [{ name: 'month', label: 'Tháng của kỳ', type: 'month', required: true }];
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh',
});
const apartmentFilters = [{ name: 'apartmentCode', label: 'Mã căn' }];
const periodColumns = [
  ['Tháng', (row) => row.month, 'identifier'], ['Trạng thái', (row) =>
    <StatusBadge tone={row.status === 'DRAFT' ? 'info' : 'success'}>{row.status === 'DRAFT' ? 'Đang thu' : 'Đã chốt'}</StatusBadge>],
  ['Tổng phải thu', (row) => amount(row.total), 'numeric'], ['Đã thu', (row) => amount(row.paid), 'numeric'],
  ['Còn phải thu', (row) => amount(row.balance), 'numeric'], ['Tỷ lệ thu', (row) => String(row.collectionRate).replace('.', ',') + '%', 'numeric'],
];
const chargeColumns = [
  ['Căn hộ', (row) => row.apartmentCode], ['Hộ gia đình', (row) => row.householdLabel],
  ['Loại phí', (row) => row.feeName], ['Diện tích (m²)', (row) => row.areaM2], ['Số lượng tính phí', (row) => row.quantity],
  ['Đơn giá', (row) => formatFeePrice(row.unitPrice)], ['Số tiền', (row) => amount(row.amount)],
  ['Đã thu', (row) => amount(row.paid)], ['Còn phải thu', (row) => amount(row.balance)],
];
const issueColumns = [
  ['Căn hộ', (row) => row.apartmentCode], ['Loại phí', (row) => row.feeName],
  ['Lý do bỏ qua', (row) => row.message],
  ['Xử lý', (row) => row.requiresConfirmation ? 'Cần rà soát trước khi chốt' : 'Loại trừ theo quy tắc'],
];
const noticeColumns = [
  ['Căn hộ', (row) => row.apartmentCode], ['Hộ gia đình', (row) => row.householdLabel],
  ['Chủ hộ', (row) => row.headName], ['Phải thu ban đầu', (row) => amount(row.total)],
  ['Đã thanh toán', (row) => amount(row.paid)], ['Còn phải nộp', (row) => amount(row.balance)],
];
const tabs = [['charges', 'Khoản đã lập'], ['issues', 'Bỏ qua'], ['notices', 'Thông báo theo hộ']];

export default function BillingPeriods({ preview = false }) {
  const [period, setPeriod] = useState(null);
  const [tab, setTab] = useState('charges');
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const confirmDialog = useRef(null);
  const confirmTrigger = useRef(null);
  const base = period ? '/billing-periods/' + period.id : '';

  async function change(action, confirmed = false) {
    const finalize = action === 'finalize';
    if (!confirmed && !window.confirm(finalize ? 'Chốt kỳ thu tháng ' + period.month + '?' : 'Phát sinh thêm các khoản còn thiếu của kỳ?')) return;
    setBusy(true);
    setMessage(null);
    try {
      const updated = await sessionAction(base + '/' + action, {
        revision: period.revision, ...(finalize ? { acceptWarnings: acknowledged } : {}),
      });
      setPeriod(updated);
      setNotice(null);
      setAcknowledged(false);
      setVersion((value) => value + 1);
      setMessage({ text: finalize ? 'Đã chốt kỳ. Thủ quỹ vẫn có thể thu các khoản còn nợ.' : 'Đã phát sinh bổ sung và cập nhật danh sách bỏ qua.' });
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function showNotice(householdId) {
    setBusy(true);
    setMessage(null);
    setNotice(null);
    try {
      setNotice(await api(base + '/notices/' + householdId + '?preview=true'));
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
    setAcknowledged(false);
    setTab('charges');
    try {
      setPeriod(await api('/billing-periods/' + id));
    } catch (error) {
      setMessage({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Management title="Kỳ thu" description="Lập phí bắt buộc theo tháng. Khoản cũ giữ nguyên khi phát sinh bổ sung."
      endpoint="/billing-periods" fields={fields} columns={periodColumns} createOnly refreshKey={version}
      filters={[{ name: 'month', label: 'Lọc theo tháng', type: 'month' }]}
      actions={(row) => <button className="outline" disabled={busy} onClick={() => showPeriod(row.id)}>Xem khoản thu</button>} />
    {message && <p className="notice" role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {period && <>
      <section className="panel management">
        <h2>Khoản thu tháng {period.month}</h2>
        {preview && <ol className="smart-period-steps" aria-label="Quy trình kỳ thu">
          {['Thiết lập', 'Tính phí', 'Rà soát', 'Chốt kỳ thu', 'Thu phí', 'Đối soát'].map((step, index) =>
            <li key={step} aria-current={index === (period.status === 'FINALIZED' ? 4 : 2) ? 'step' : undefined}>{step}</li>)}
        </ol>}
        <MetricList entries={[
          ...(period.apartmentCount != null ? [['Số căn áp dụng', period.apartmentCount]] : []),
          ['Số khoản', period.chargeCount], ['Phải thu', amount(period.total)],
          ['Đã thu', amount(period.paid)], ['Còn phải thu', amount(period.balance)],
        ]} />
        {period.warnings && <details className="billing-warning" open={period.requiresConfirmation || undefined}>
          <summary>Cảnh báo phát sinh</summary>
          <ul>{period.warnings.split('\n').map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </details>}
        {period.status === 'DRAFT' && <>
          {period.requiresConfirmation && <label>
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
            Tôi đã rà soát cảnh báo phát sinh của kỳ này
          </label>}
          <div className="management-actions">
            <button className="outline" disabled={busy} onClick={() => change('regenerate')}>Phát sinh khoản còn thiếu</button>
            <button className="primary" disabled={busy || !period.chargeCount || (period.requiresConfirmation && !acknowledged)}
              ref={confirmTrigger} onClick={() => preview ? confirmDialog.current.showModal() : change('finalize')}>Chốt kỳ</button>
          </div>
          {!period.chargeCount && <p>Kỳ cần có ít nhất một khoản phải thu trước khi chốt.</p>}
        </>}
      </section>
      {preview && <dialog ref={confirmDialog} className="panel management smart-dialog" aria-labelledby="period-confirm-title"
        onClose={() => confirmTrigger.current?.focus()}>
        <h2 id="period-confirm-title">Chốt kỳ thu tháng {period.month}?</h2>
        <p>Kỳ có {period.chargeCount} khoản phải thu, tổng {amount(period.total)}. Sau khi chốt, số tiền đã lập được giữ để phát hành thông báo và tiếp tục thu.</p>
        <div className="management-actions smart-action-row">
          <button className="outline" autoFocus onClick={() => confirmDialog.current.close()}>Quay lại rà soát</button>
          <button className="primary" onClick={() => { confirmDialog.current.close(); change('finalize', true); }}>Xác nhận chốt kỳ</button>
        </div>
      </dialog>}
      <nav className="management-actions residency-tabs" aria-label="Chi tiết kỳ thu">
        {tabs.map(([key, label]) => <button key={key} className={tab === key ? 'primary' : 'outline'}
          aria-pressed={tab === key} onClick={() => { setTab(key); setNotice(null); }}>
          {label}{key === 'issues' && period.issueCount > 0 ? ' (' + period.issueCount + ')' : ''}
        </button>)}
      </nav>
      {tab === 'charges' && <Management key={base + '/charges'} refreshKey={version} title="Khoản đã lập" heading="h2"
        endpoint={base + '/charges'} readOnly columns={chargeColumns} filters={apartmentFilters} />}
      {tab === 'issues' && <Management key={base + '/issues'} refreshKey={version} title="Danh sách bỏ qua" heading="h2"
        endpoint={base + '/issues'} readOnly columns={issueColumns} />}
      {tab === 'notices' && <>
        {period.status === 'FINALIZED' && <div className="management-actions">
          <CsvDownload preview={preview} path={base + '/notices/export'}>Xuất toàn bộ danh sách thông báo CSV</CsvDownload>
        </div>}
        <Management key={base + '/notices'} refreshKey={version} title="Thông báo thu theo hộ" heading="h2"
          description={period.status === 'FINALIZED' ? 'Mỗi hộ có một thông báo tổng hợp theo kỳ.' : 'Bản xem trước. Chốt kỳ trước khi phát hành.'}
          endpoint={base + '/notices'} readOnly columns={noticeColumns} filters={apartmentFilters}
          actions={(row) => <button className="outline" disabled={busy} onClick={() => showNotice(row.id)}>Xem thông báo</button>} />
      </>}
    </>}
    {notice && <BillingNotice notice={notice} mock={preview} onClose={() => setNotice(null)} />}
  </>;
}

function BillingNotice({ notice, onClose, mock }) {
  return <article className="panel management period-fee-notice print-document" aria-label="Bản thông báo thu theo hộ">
    <p className="document-brand">BlueMoon · Quản lý chung cư</p>
    <h2>Thông báo thu tháng {notice.period}</h2>
    {mock && <p className="notice">Thông báo mẫu · Dữ liệu mô phỏng</p>}
    {notice.preview && <p className="notice">Bản xem trước · kỳ chưa chốt · chưa phát hành</p>}
    <p>Căn {notice.apartmentCode} · {notice.householdLabel}</p>
    <p>Chủ hộ tại lúc lập khoản {notice.headName ?? 'Chưa có dữ liệu lịch sử'}</p>
    <p>Thời điểm lập {dateTime.format(new Date(notice.generatedAt))} (giờ Việt Nam)</p>
    <TableRegion label="Chi tiết thông báo thu"><table>
      <thead><tr>{['Loại phí', 'Diện tích (m²)', 'Số lượng', 'Đơn giá', 'Phải thu', 'Đã thanh toán', 'Còn phải nộp']
        .map((label, index) => <th key={label} scope="col" className={index > 0 ? 'numeric' : undefined}>{label}</th>)}</tr></thead>
      <tbody>{notice.items.map((item) => <tr key={item.id}>
        <td>{item.feeName}</td><td className="numeric">{item.areaM2}</td><td className="numeric">{item.quantity} {item.unit}</td>
        <td className="numeric">{formatFeePrice(item.unitPrice)}</td><td className="numeric">{amount(item.amount)}</td>
        <td className="numeric">{amount(item.paid)}</td><td className="numeric">{amount(item.balance)}</td>
      </tr>)}</tbody>
    </table></TableRegion>
    <dl className="collection-summary" aria-label="Tổng của thông báo">
      <div><dt>Tổng phải thu ban đầu</dt><dd>{amount(notice.total)}</dd></div>
      <div><dt>Tổng đã thanh toán</dt><dd>{amount(notice.paid)}</dd></div>
      <div><dt>Còn phải nộp</dt><dd><strong>{amount(notice.balance)}</strong></dd></div>
    </dl>
    <p>Số liệu tại thời điểm lập. Phiếu thu được cấp riêng sau khi thủ quỹ ghi nhận thanh toán.</p>
    <div className="management-actions no-print">
      {!notice.preview && <button className="primary" onClick={() => window.print()}>In thông báo</button>}
      <button className="outline" onClick={onClose}>Đóng thông báo</button>
    </div>
  </article>;
}
