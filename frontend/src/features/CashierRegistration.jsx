import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sessionAction } from '../api/client';
import useApiData from '../api/useApiData';
import Management, { Field } from '../components/Management';
import { ErrorState, LoadingState, StatusBadge } from '../components/Surface';
import { confirmNewPassword, confirmPassword, newPassword } from './AccountPassword';

const applicationPath = '/cashier-registration';
const queuePath = '/accounts/registration-requests';
const fields = [
  { name: 'fullName', label: 'Họ và tên', required: true, maxLength: 150, autoComplete: 'name' },
  { name: 'login', label: 'Tên đăng nhập mong muốn', required: true, pattern: '[A-Za-z0-9._\\-]{3,120}',
    maxLength: 120, autoComplete: 'username' },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', maxLength: 16, autoComplete: 'tel' },
  { name: 'email', label: 'Email', type: 'email', maxLength: 180, autoComplete: 'email' },
];
const states = [['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối']];
const time = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});

export default function CashierRegistration() {
  const { data: buildings, error: loadError } = useApiData(applicationPath + '/buildings');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [sent, setSent] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { newPassword: password, confirmPassword: confirmation, ...values } =
      Object.fromEntries(new FormData(event.currentTarget));
    const input = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]));
    const passwordError = confirmNewPassword({ newPassword: password, confirmPassword: confirmation });
    if (passwordError || (!input.phone && !input.email)) {
      setProblem({ message: passwordError || 'Nhập ít nhất số điện thoại hoặc email.' });
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await sessionAction(applicationPath, {
        ...input, phone: input.phone || null, email: input.email || null, password, confirmPassword: confirmation,
      });
      setSent(input.login);
    } catch (error) {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel login smart-registration">
    <h1>Đăng ký thủ quỹ</h1>
    {sent ? <p className="success" role="status">
      Đã gửi yêu cầu cho tài khoản <strong>{sent}</strong>. Sau khi Admin duyệt, đăng nhập bằng mật khẩu bạn vừa đặt.
    </p> : <>
      <p>Nhập thông tin liên hệ và chọn tòa bạn muốn phụ trách.</p>
      {loadError ? <ErrorState>{loadError}</ErrorState> : !buildings ? <LoadingState>Đang tải danh sách tòa…</LoadingState>
        : !buildings.length ? <p className="notice">Chưa có tòa đang hoạt động để đăng ký.</p> :
        <form onSubmit={submit}>
          <div className="management-fields">
            {fields.map((field) => <Field key={field.name} field={field} error={problem?.fieldErrors?.[field.name]} />)}
            <Field field={{ name: 'buildingId', label: 'Tòa muốn phụ trách', required: true,
              options: [['', 'Chọn tòa'], ...buildings.map(({ id, name }) => [id, name])] }}
              error={problem?.fieldErrors?.buildingId} />
            <Field field={{ ...newPassword, label: 'Mật khẩu' }} error={problem?.fieldErrors?.password} />
            <Field field={{ ...confirmPassword, label: 'Nhập lại mật khẩu' }} error={problem?.fieldErrors?.confirmPassword} />
          </div>
          <label htmlFor="cashier-registration-note">Ghi chú
            <textarea id="cashier-registration-note" name="note" rows={3} maxLength={500} />
          </label>
          {problem && <ErrorState>{problem.message}</ErrorState>}
          <button className="primary" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
        </form>}
    </>}
    <Link to="/dang-nhap">Về đăng nhập</Link>
  </section>;
}

const queueColumns = [
  ['Họ và tên', (row) => row.fullName], ['Tên đăng nhập', (row) => row.login],
  ['Liên hệ', (row) => [row.phone, row.email].filter(Boolean).join(' · ')], ['Tòa', (row) => row.buildingName],
  ['Ghi chú', (row) => row.note && <span className="resident-feedback-content">{row.note}</span>],
  ['Trạng thái', (row) => <>
    <StatusBadge tone={{ PENDING: 'warning', APPROVED: 'success' }[row.status]}>
      {states.find(([key]) => key === row.status)?.[1]}
    </StatusBadge>
    {row.status === 'PENDING' && !row.hasPassword && <p>Yêu cầu cũ chưa có mật khẩu.</p>}
    {row.reason && <p className="resident-feedback-content">{row.reason}</p>}
  </>],
  ['Gửi lúc', (row) => time.format(new Date(row.submittedAt))],
];

export function CashierRegistrationQueue() {
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [rejection, setRejection] = useState(null);
  const [notice, setNotice] = useState(null);

  async function review(row, decision, reason) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await sessionAction(queuePath + '/' + row.id + '/review', { decision, reason });
      setRejection(null);
      setVersion((value) => value + 1);
      setNotice({ message: decision === 'APPROVED' ? 'Đã duyệt và tạo tài khoản thủ quỹ.' : 'Đã từ chối yêu cầu.' });
    } catch (error) {
      setNotice({ message: error.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  function reject(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason').trim();
    if (!reason) {
      setNotice({ message: 'Nhập lý do từ chối.', error: true });
      return;
    }
    review(rejection, 'REJECTED', reason);
  }

  return <Management endpoint={queuePath} columns={queueColumns} readOnly title="Yêu cầu đăng ký thủ quỹ"
    description="Duyệt để kích hoạt tài khoản với mật khẩu người đăng ký đã đặt."
    headerAction={<button className="outline" onClick={() => setVersion((value) => value + 1)}>Tải lại</button>}
    refreshKey={version} filters={[{ name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ...states] }]}
    actions={(row) => row.status === 'PENDING' && <>
      <button className="primary" disabled={busy || !!rejection || !row.hasPassword} onClick={() => {
        if (window.confirm('Duyệt đăng ký thủ quỹ ' + row.login + '?')) review(row, 'APPROVED');
      }}>Duyệt</button>
      <button className="outline" disabled={busy || !!rejection} onClick={() => {
        setNotice(null);
        setRejection(row);
      }}>Từ chối</button>
    </>}>
    {notice && <p className={notice.error ? 'notice' : 'success'}
      role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    {rejection && <form className="management-form" onSubmit={reject} aria-labelledby="reject-cashier-title">
      <h2 id="reject-cashier-title">Từ chối đăng ký của {rejection.fullName}</h2>
      <label htmlFor="cashier-rejection-reason">Lý do từ chối</label>
      <textarea id="cashier-rejection-reason" name="reason" rows={3} maxLength={500} required />
      <div className="management-actions">
        <button className="primary" disabled={busy}>Xác nhận từ chối</button>
        <button type="button" className="outline" disabled={busy} onClick={() => setRejection(null)}>Hủy</button>
      </div>
    </form>}
  </Management>;
}
