import { useEffect, useId, useRef, useState } from 'react';
import { api, sessionAction } from '../api/client';
import { EmptyState, ErrorState, LoadingState, TableRegion } from './Surface';

export default function Management({ title, description, heading: Heading = 'h1', endpoint, filters = [], fields, columns, detail, readOnly = false, createOnly = false, canEdit = () => true, actions, actionIndex = columns.length, renderSummary, initialQuery = {}, fixedQuery, refreshKey, payload = (input) => input, headerAction, children, createLabel = 'Thêm mới', createdMessage = 'Đã lưu dữ liệu.' }) {
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [selected, setSelected] = useState(null);
  const formHeading = useRef(null);
  const detailHeading = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (form) formHeading.current?.focus();
    if (selected) detailHeading.current?.focus();
  }, [form, selected]);

  const fixedParams = new URLSearchParams(fixedQuery).toString();
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page, ...query, ...Object.fromEntries(new URLSearchParams(fixedParams)) });
    setLoading(true);
    setError('');
    api(endpoint + '?' + params, { signal: controller.signal })
      .then(setResult)
      .catch((problem) => { if (problem.name !== 'AbortError') setError(problem.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, page, query, version, refreshKey, fixedParams]);

  function search(event) {
    event.preventDefault();
    const nonempty = [...new FormData(event.currentTarget)].filter(([, value]) => value !== '');
    setPage(0);
    setQuery(Object.fromEntries(nonempty));
  }

  async function save(event) {
    event.preventDefault();
    if (form.id && !window.confirm('Xác nhận lưu thay đổi?')) return;
    setBusy(true);
    setFeedback(null);
    try {
      const input = Object.fromEntries(new FormData(event.currentTarget));
      const values = fields(form).reduce((data, field) => {
        data[field.name] = field.parse ? field.parse(input[field.name]) : input[field.name];
        return data;
      }, {});
      await sessionAction(endpoint + (form.id ? '/' + form.id : ''), payload(values), form.id ? 'PATCH' : 'POST');
      setForm(null);
      setSelected(null);
      setFeedback({ message: form.id ? 'Đã lưu dữ liệu.' : createdMessage });
      setVersion((value) => value + 1);
    } catch (problem) {
      setFeedback({ message: problem.message, fields: problem.fieldErrors, error: true });
    } finally {
      setBusy(false);
    }
  }

  async function showDetail(row, event) {
    trigger.current = event.currentTarget;
    try {
      setSelected(await api(endpoint + '/' + row.id));
    } catch (problem) {
      setFeedback({ message: problem.message, error: true });
    }
  }

  function openForm(row, event) {
    trigger.current = event.currentTarget;
    setFeedback(null);
    setSelected(null);
    setForm(row);
  }

  function closeForm() {
    setForm(null);
    setFeedback(null);
    trigger.current?.focus();
  }

  const displayColumns = [...columns];
  if (!readOnly || detail || actions) {
    displayColumns.splice(actionIndex, 0, ['Thao tác', (row) => <div className="management-actions">
      {detail && <button className="outline" onClick={(event) => showDetail(row, event)}>Chi tiết</button>}
      {!readOnly && !createOnly && canEdit(row) && <button className="outline" onClick={(event) => openForm(row, event)}>Sửa</button>}
      {actions?.(row)}
    </div>, 'action-cell']);
  }

  return <section className="panel management">
    <div className="management-head">
      <div><Heading>{title}</Heading>{description && <p>{description}</p>}</div>
      {!readOnly && <button className="primary" onClick={(event) => openForm({}, event)}>{createLabel}</button>}
      {headerAction}
    </div>
    {children}
    {filters.length > 0 && <form className="management-filters" onSubmit={search}>
      {filters.map((field) => <Field key={field.name} field={field} value={initialQuery[field.name]} />)}
      <button className="outline">Tìm kiếm</button>
    </form>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'notice' : 'success'}>{feedback.message}</p>}
    {form && <form className="management-form" key={form.id ?? 'new'} onSubmit={save}>
      <h2 ref={formHeading} tabIndex={-1}>{form.id ? 'Cập nhật thông tin' : createLabel}</h2>
      <div className="management-fields">{fields(form).map((field) =>
        <Field key={field.name} field={field} value={field.read ? field.read(form) : form[field.name]}
          error={feedback?.fields?.[field.errorKey ?? field.name]} />)}</div>
      <div className="management-actions">
        <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
        <button type="button" className="outline" disabled={busy} onClick={closeForm}>Hủy</button>
      </div>
    </form>}
    {selected && <div className="management-form">
      <h2 ref={detailHeading} tabIndex={-1}>Chi tiết</h2>
      <dl>{detail.map(([label, read]) => <div key={label}><dt>{label}</dt><dd>{read(selected) ?? '—'}</dd></div>)}</dl>
      <button className="outline" onClick={() => { setSelected(null); trigger.current?.focus(); }}>Đóng</button>
    </div>}
    {!loading && !error && result && renderSummary?.(result)}
    {loading ? <LoadingState>Đang tải dữ liệu…</LoadingState> : error ?
      <ErrorState onRetry={() => setVersion(version + 1)}>{error}</ErrorState> :
      !result?.items.length ? <EmptyState>Không tìm thấy dữ liệu.</EmptyState> : <TableRegion label={title}>
        <table><thead><tr>{displayColumns.map(([label, , align]) => <th key={label} scope="col" className={align}>{label}</th>)}</tr></thead>
          <tbody>{result.items.map((row) => <tr key={row.id}>
            {displayColumns.map(([label, read, align]) => <td key={label} className={align}>{read(row) ?? '—'}</td>)}
          </tr>)}</tbody></table>
      </TableRegion>}
    {result?.total > result?.size && <nav className="management-actions pagination" aria-label={'Phân trang ' + title}>
      <button className="outline" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page + 1} / {Math.ceil(result.total / result.size)}</span>
      <button className="outline" disabled={(page + 1) * result.size >= result.total || loading} onClick={() => setPage(page + 1)}>Trang sau</button>
    </nav>}
  </section>;
}

export function Field({ field, value, error }) {
  const { name, label, options, type = 'text', required, min, max, maxLength, minLength, step, pattern, autoComplete, maxBytes } = field;
  const inputId = useId();
  const errorId = inputId + '-error';
  const [visible, setVisible] = useState(false);
  const control = {
    id: inputId, name, required, defaultValue: value ?? field.defaultValue ?? '',
    'aria-invalid': error ? true : undefined, 'aria-describedby': error ? errorId : undefined,
  };
  if (type === 'password') return <div className="password-field">
    <label htmlFor={inputId}>{label}</label>
    <div className="password-control">
      <input {...control} type={visible ? 'text' : 'password'} maxLength={maxLength}
        minLength={minLength} autoComplete={autoComplete} onChange={(event) => {
          const input = event.currentTarget;
          input.setCustomValidity(maxBytes && new TextEncoder().encode(input.value).length > maxBytes
            ? 'Mật khẩu tối đa ' + maxBytes + ' byte UTF-8.' : '');
        }} />
      <button type="button" className="outline" aria-controls={inputId}
        aria-label={(visible ? 'Ẩn ' : 'Hiện ') + label.toLowerCase()} onClick={() => setVisible((value) => !value)}>
        {visible ? 'Ẩn' : 'Hiện'}
      </button>
    </div>
    {error && <small id={errorId} role="alert">{error}</small>}
  </div>;
  return <div className="field"><label htmlFor={inputId}>{label}</label>
    {options ? <select {...control}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
      : <input {...control} type={type} min={min} max={max} maxLength={maxLength} minLength={minLength} step={step} pattern={pattern} autoComplete={autoComplete} />}
    {error && <small id={errorId} role="alert">{error}</small>}
  </div>;
}
