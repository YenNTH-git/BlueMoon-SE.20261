import { useState } from 'react';
import { sessionAction } from '../api/client';
import useApiData from '../api/useApiData';
import Management from '../components/Management';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import { formatMoney } from './PaymentForm';
import { PaymentTable, Pagination } from './Transactions';

const base = '/resident-portal';
const time = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
});
const roleLabels = { HEAD: 'Chủ hộ', MEMBER: 'Thành viên', TENANT: 'Người thuê' };
const typeLabels = { PERMANENT: 'Thường trú', TEMPORARY: 'Tạm trú' };
const residence = {
  RECORDED: 'Đã lập hồ sơ', ARRIVAL: 'Đang cư trú', DEPARTURE: 'Đã chuyển đi',
  TEMP_STAY: 'Đang tạm trú', TEMP_ABSENCE: 'Đang tạm vắng',
};
const paymentStatus = { PAID: 'Đã đóng', PARTIAL: 'Đóng một phần', UNPAID: 'Chưa đóng' };
const moneyCell = (field) => (row) => formatMoney(row[field]);
const submitted = ['Thời điểm gửi', (row) => time.format(new Date(row.submittedAt))];
const feedbackContent = ['Nội dung', (row) => <span className="resident-feedback-content">{row.content}</span>];

function requestStatus(member) {
  const labels = { PENDING: member ? 'Chờ xác minh' : 'Đang xử lý', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' };
  return ['Trạng thái', (row) => <StatusBadge tone={{ PENDING: 'warning', APPROVED: 'success' }[row.status]}>
    {labels[row.status]}
  </StatusBadge>];
}

const memberColumns = [
  ['Họ và tên', (row) => row.fullName], ['Điện thoại', (row) => row.phone],
  ['Vai trò', (row) => roleLabels[row.role]], ['Loại cư trú', (row) => typeLabels[row.residencyType]],
  requestStatus(true), submitted,
];
const memberFields = [
  { name: 'fullName', label: 'Họ và tên', minLength: 3, maxLength: 150, required: true },
  { name: 'phone', label: 'Điện thoại', type: 'tel', minLength: 9, maxLength: 16, required: true },
  { name: 'role', label: 'Vai trò', options: [['', 'Chọn vai trò'], ['MEMBER', 'Thành viên'], ['TENANT', 'Người thuê']], required: true },
  { name: 'residencyType', label: 'Loại cư trú', options: [['', 'Chọn loại cư trú'], ...Object.entries(typeLabels)], required: true },
];

export function ResidentHome() {
  const { data, error } = useApiData(base + '/home');
  return <section className="panel management">
    <h1>Căn hộ của tôi</h1>
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải căn hộ…</LoadingState> : <>
      <dl className="account-facts">
        <div><dt>Mã căn</dt><dd>{data.code}</dd></div>
        <div><dt>Tòa</dt><dd>{data.tower}</dd></div>
        <div><dt>Tầng</dt><dd>{data.floor}</dd></div>
        <div><dt>Diện tích</dt><dd>{data.areaM2} m²</dd></div>
        <div><dt>Hộ gia đình</dt><dd>{data.householdLabel}</dd></div>
      </dl>
      <h2>Thành viên trong hộ</h2>
      {!data.members.length ? <EmptyState>Chưa có thông tin thành viên.</EmptyState> :
        <TableRegion label="Thành viên trong hộ"><table>
          <thead><tr>{['Họ và tên', 'Vai trò', 'Loại cư trú', 'Tình trạng', 'Xác minh']
            .map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>{data.members.map((row) => <tr key={row.id}>
            <td>{row.fullName}</td><td>{roleLabels[row.role]}</td><td>{typeLabels[row.residencyType]}</td>
            <td>{residence[row.currentStatus] ?? 'Chưa ghi nhận'}</td>
            <td>{row.verificationStatus === 'VERIFIED' ? 'Đã xác minh' : 'Chờ xác minh'}</td>
          </tr>)}</tbody>
        </table></TableRegion>}
    </>}
  </section>;
}

export function ResidentMembers() {
  return <Management title="Hộ gia đình" description="Gửi yêu cầu thêm nhân khẩu và theo dõi kết quả xác minh."
    endpoint={base + '/members'} columns={memberColumns} fields={() => memberFields} createOnly createLabel="Thêm nhân khẩu"
    createdMessage="Đã gửi yêu cầu thêm nhân khẩu. Yêu cầu đang chờ Admin xác minh." />;
}

const chargeColumns = [
  ['Tháng', (row) => row.month, 'identifier'], ['Loại phí', (row) => row.feeName],
  ['Phải đóng', moneyCell('amount'), 'numeric'], ['Đã đóng', moneyCell('paid'), 'numeric'],
  ['Còn lại', moneyCell('balance'), 'numeric'], ['Trạng thái', (row) => paymentStatus[row.paymentStatus]],
];

export function ResidentCharges() {
  return <Management title="Khoản phải đóng" endpoint={base + '/charges'} readOnly columns={chargeColumns}
    detail={[['Căn hộ', (row) => row.apartmentCode], ...chargeColumns, ['Số lượng', (row) => row.quantity]]}
    filters={[{ name: 'month', label: 'Tháng', type: 'month' }]}
    renderSummary={({ summary }) => <dl className="collection-summary" aria-label="Tổng theo tháng">
      <div><dt>Tổng phải đóng</dt><dd>{formatMoney(summary.amount)}</dd></div>
      <div><dt>Đã đóng</dt><dd>{formatMoney(summary.paid)}</dd></div>
      <div><dt>Còn lại</dt><dd>{formatMoney(summary.balance)}</dd></div>
    </dl>} />;
}

export function ResidentTransactions() {
  const [page, setPage] = useState(0);
  const { data, error } = useApiData(base + '/transactions?page=' + page);
  return <section className="panel management">
    <h1>Giao dịch</h1>
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải giao dịch…</LoadingState> : <>
      <PaymentTable items={data.items} />
      <Pagination result={data} change={setPage} />
    </>}
  </section>;
}

export function ResidentCampaigns() {
  return <Management title="Đóng góp" endpoint={base + '/campaigns'} readOnly columns={[
    ['Quỹ đang mở', (row) => row.title], ['Mục đích', (row) => row.purpose], ['Đến ngày', (row) => row.endOn],
    ['Mục tiêu', moneyCell('target'), 'numeric'], ['Đã nhận', moneyCell('received'), 'numeric'],
    ['Tiến độ', (row) => row.percent == null ? '—' : row.percent + '%', 'numeric'],
  ]} />;
}

function useWriteAction() {
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  async function run(path, body, message, method = 'POST') {
    if (busy) return false;
    setBusy(true);
    setNotice(null);
    try {
      await sessionAction(path, body, method);
      setVersion((current) => current + 1);
      setNotice({ message });
      return true;
    } catch (error) {
      setNotice({ message: error.message, error: true });
      return false;
    } finally {
      setBusy(false);
    }
  }
  const feedback = notice && <p role={notice.error ? 'alert' : 'status'}
    className={notice.error ? 'notice' : 'success'}>{notice.message}</p>;
  return { busy, version, run, feedback, reload: () => setVersion((current) => current + 1) };
}

export function ResidentFeedback() {
  const action = useWriteAction();
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const content = new FormData(form).get('content').trim();
    if (!content) {
      const input = form.elements.namedItem('content');
      input.setCustomValidity('Nhập nội dung phản ánh.');
      input.reportValidity();
      return;
    }
    if (await action.run(base + '/feedback', { content }, 'Đã gửi phản ánh.')) form.reset();
  }
  return <Management title="Phản ánh" endpoint={base + '/feedback'} readOnly refreshKey={action.version}
    columns={[feedbackContent, requestStatus(false), submitted]}>
    <form className="management-form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="resident-feedback">Nội dung phản ánh hoặc yêu cầu</label>
        <textarea id="resident-feedback" name="content" required rows={4} maxLength={2000}
          onInput={(event) => event.currentTarget.setCustomValidity('')} />
      </div>
      <button className="primary" disabled={action.busy}>Gửi phản ánh</button>
    </form>
    {action.feedback}
  </Management>;
}

export function ResidentReview({ member = false }) {
  const action = useWriteAction();
  const endpoint = base + '/admin/' + (member ? 'members' : 'feedback');
  const columns = [
    ['Mã căn', (row) => row.apartmentCode, 'identifier'],
    ...(member ? memberColumns : [feedbackContent, requestStatus(false), submitted]),
  ];
  return <Management title={member ? 'Yêu cầu thêm nhân khẩu' : 'Phản ánh'} endpoint={endpoint} readOnly
    description={member ? 'Duyệt yêu cầu do chủ hộ gửi để thêm người vào danh sách Nhân khẩu.' : undefined}
    headerAction={member && <button className="outline" disabled={action.busy} onClick={action.reload}>Tải lại yêu cầu</button>}
    refreshKey={action.version} columns={columns} filters={[{ name: 'status', label: 'Trạng thái', options: [
      ['', 'Tất cả'], ['PENDING', member ? 'Chờ xác minh' : 'Đang xử lý'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối'],
    ] }]} actions={(row) => row.status === 'PENDING' && <>
      <button className="primary" disabled={action.busy} onClick={() =>
        action.run(endpoint + '/' + row.id + '/review', { decision: 'APPROVED' }, 'Đã duyệt yêu cầu.')}>Duyệt</button>
      <button className="outline" disabled={action.busy} onClick={() =>
        action.run(endpoint + '/' + row.id + '/review', { decision: 'REJECTED' }, 'Đã từ chối yêu cầu.')}>Từ chối</button>
    </>}>{action.feedback}</Management>;
}

const accountFields = [
  { name: 'apartmentCode', label: 'Mã căn', required: true, maxLength: 32 },
  { name: 'login', label: 'Tên đăng nhập', required: true, pattern: '[A-Za-z0-9._\\-]{3,120}', maxLength: 120 },
  { name: 'displayName', label: 'Họ tên hiển thị', required: true, maxLength: 150 },
  { name: 'initialPassword', label: 'Mật khẩu ban đầu', type: 'password', required: true, minLength: 8, maxBytes: 72, autoComplete: 'new-password' },
];

export function ResidentAccounts() {
  const action = useWriteAction();
  const endpoint = base + '/admin/accounts';
  return <Management title="Tài khoản chủ hộ" description="Cấp tài khoản cho chủ hộ hiện hành của căn."
    endpoint={endpoint} fields={() => accountFields} createOnly createLabel="Cấp tài khoản"
    refreshKey={action.version} payload={({ apartmentCode, ...account }) => ({ apartmentCode, account })}
    columns={[
      ['Mã căn', (row) => row.apartmentCode, 'identifier'], ['Tên đăng nhập', (row) => row.login],
      ['Họ tên hiển thị', (row) => row.displayName], ['Trạng thái', (row) => row.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'],
    ]}
    actions={(row) => {
      const locked = row.status === 'ACTIVE';
      return <button className="outline" disabled={action.busy} onClick={() =>
        action.run(endpoint + '/' + row.id, { locked }, locked ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', 'PATCH')}>
        {locked ? 'Khóa' : 'Mở khóa'}
      </button>;
    }}>{action.feedback}</Management>;
}
