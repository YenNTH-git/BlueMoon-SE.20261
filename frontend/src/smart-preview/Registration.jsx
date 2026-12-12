import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from '../components/Management';
import { ErrorState, LoadingState, StatusBadge } from '../components/Surface';
import { sessionAction } from '../api/client';
import useApiData from '../api/useApiData';
import { read } from './store';

const tokenKey = 'bluemoon.smart-preview.registration';
const fields = [
  { name: 'displayName', label: 'Họ và tên', required: true, maxLength: 150, autoComplete: 'name' },
  { name: 'login', label: 'Tên đăng nhập mong muốn', required: true, maxLength: 120, autoComplete: 'username' },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', required: true, autoComplete: 'tel', maxLength: 20 },
  { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email', maxLength: 150 },
];

export function LoginLinks() {
  const [accounts] = useState(() => read().accounts.filter((row) => ['admin', 'cashier-a', 'cashier-ab'].includes(row.id)));
  return <div className="smart-login-links">
    <Link to="/dang-ky-thu-quy">Đăng ký thủ quỹ</Link>
    <Link to="/trang-thai-dang-ky">Tra cứu yêu cầu</Link>
    <details>
      <summary>Tài khoản mẫu trong trình duyệt này</summary>
      <dl>{accounts.map((row) => <div key={row.id}>
        <dt>{row.displayName}</dt><dd><code>{row.login}</code> / <code>{row.password}</code></dd>
      </div>)}</dl>
    </details>
  </div>;
}

export function Registration() {
  const { data: towers, error: towersError } = useApiData('/smart/registration-towers');
  const [result, setResult] = useState(null);
  const [problem, setProblem] = useState(null);
  const [busy, setBusy] = useState(false);
  const success = useRef(null);
  async function submit(event) {
    event.preventDefault();
    const input = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]));
    setProblem(null);
    setBusy(true);
    try {
      const receipt = await sessionAction('/smart/registrations', input);
      sessionStorage.setItem(tokenKey, receipt.token);
      setResult(receipt);
      requestAnimationFrame(() => success.current?.focus());
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }
  return <section className="panel login smart-registration">
    <h1>Đăng ký thủ quỹ</h1>
    {result ? <div ref={success} tabIndex={-1} role="status">
      <p className="success">Yêu cầu đăng ký đã được gửi đến Ban quản trị. Bạn có thể đăng nhập sau khi tài khoản được phê duyệt.</p>
      <p>Mã tra cứu <code className="operation-key">{result.token}</code></p>
      <p>Giữ mã này để xem trạng thái yêu cầu.</p>
      <Link className="primary" to="/trang-thai-dang-ky">Tra cứu trạng thái</Link>
    </div> : <>
      <p>Gửi thông tin để Ban quản trị xét duyệt tài khoản thu phí.</p>
      {towersError ? <ErrorState>{towersError}</ErrorState> : !towers ? <LoadingState>Đang tải danh sách tòa…</LoadingState> :
        <form onSubmit={submit}>
          <div className="management-fields">
            {fields.map((field) => <Field key={field.name} field={field} error={problem?.fieldErrors?.[field.name]} />)}
            <Field field={{ name: 'towerId', label: 'Tòa nhà mong muốn phụ trách', required: true,
              options: [['', 'Chọn tòa'], ...towers.map(({ id, name }) => [id, name])] }} error={problem?.fieldErrors?.towerId} />
          </div>
          <label>Ghi chú<textarea name="note" maxLength={500} rows={3} /></label>
          {problem && <ErrorState>{problem.message}</ErrorState>}
          <button className="primary" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
        </form>}
    </>}
    <Link to="/dang-nhap">Về đăng nhập</Link>
  </section>;
}

export function RegistrationStatus() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function lookup(event) {
    event.preventDefault();
    const token = new FormData(event.currentTarget).get('token').trim();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await sessionAction('/smart/registration-status', { token }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return <section className="panel login">
    <h1>Tra cứu trạng thái đăng ký</h1>
    <form onSubmit={lookup}>
      <label>Mã tra cứu<input name="token" defaultValue={sessionStorage.getItem(tokenKey) ?? ''} required maxLength={80} /></label>
      <button className="primary" disabled={busy}>{busy ? 'Đang tra cứu…' : 'Kiểm tra trạng thái'}</button>
    </form>
    {error && <ErrorState>{error}</ErrorState>}
    {result && <div role="status" className="smart-status">
      <StatusBadge tone={{ PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' }[result.status]}>
        {{ PENDING: 'Chờ duyệt', APPROVED: 'Đã phê duyệt', REJECTED: 'Đã từ chối' }[result.status]}
      </StatusBadge>
      {result.reason && <p>Lý do: {result.reason}</p>}
      {result.credential && <p>Tài khoản mô phỏng: <code>{result.credential.login}</code> / <code>{result.credential.password}</code></p>}
    </div>}
    <Link to="/dang-nhap">Về đăng nhập</Link>
  </section>;
}
