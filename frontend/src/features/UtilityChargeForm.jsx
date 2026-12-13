import { useEffect, useRef, useState } from 'react';
import { sessionAction } from '../api/client';
import { Field } from '../components/Management';

const fields = [
  { name: 'apartmentCode', label: 'Mã căn', maxLength: 32 },
  { name: 'month', label: 'Tháng', type: 'month' },
  { name: 'kind', label: 'Loại thu hộ', options: [
    ['', 'Chọn loại thu hộ'], ['ELECTRICITY', 'Điện'], ['WATER', 'Nước'], ['INTERNET', 'Internet'],
  ] },
  { name: 'amount', label: 'Số tiền theo thông báo (₫)', pattern: '[1-9][0-9]{0,11}', maxLength: 12 },
];

export default function UtilityChargeForm({ defaults, onSaved, onCancel }) {
  const heading = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => { heading.current?.focus(); }, []);

  async function save(event) {
    event.preventDefault();
    if (pending.current) return;
    const input = Object.fromEntries(new FormData(event.currentTarget));
    input.apartmentCode = input.apartmentCode.trim();
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      onSaved(await sessionAction('/charges/utilities', input));
    } catch (problem) {
      setError(problem);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <form className="management-form" onSubmit={save} aria-labelledby="utility-title">
    <h2 id="utility-title" ref={heading} tabIndex={-1}>Thêm khoản thu hộ</h2>
    <p>Chọn căn đang có hộ và tháng có kỳ chưa chốt.</p>
    <div className="management-fields">{fields.map((field) =>
      <Field key={field.name} field={{ ...field, required: true }} value={defaults[field.name]}
        error={error?.fieldErrors?.[field.name]} />)}</div>
    {error && <p className="notice" role="alert">{error.message}</p>}
    <div className="management-actions">
      <button className="primary" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu khoản thu hộ'}</button>
      <button type="button" className="outline" disabled={saving} onClick={onCancel}>Hủy</button>
    </div>
  </form>;
}
