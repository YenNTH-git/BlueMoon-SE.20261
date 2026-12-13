import { useEffect, useState } from 'react';
import Management from '../components/Management';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import useApiData from '../api/useApiData';
import { Link, useSearchParams } from 'react-router-dom';
import { formatMoney } from './PaymentForm';
import { api, sessionAction } from '../api/client';
import { ResidentReview } from './ResidentPortal';

const roles = [['HEAD', 'Chủ hộ'], ['MEMBER', 'Thành viên'], ['TENANT', 'Người thuê']];
const types = [['PERMANENT', 'Thường trú'], ['TEMPORARY', 'Tạm trú']];
const verifications = [['PENDING', 'Chờ xác minh'], ['VERIFIED', 'Đã xác minh']];
const labelOf = (choices, value) => choices.find(([key]) => key === value)?.[1] ?? 'Chưa ghi nhận';

const statuses = [['RECORDED', 'Đã lập hồ sơ'], ['ARRIVAL', 'Đang cư trú'], ['DEPARTURE', 'Đã chuyển đi'],
  ['TEMP_STAY', 'Đang tạm trú'], ['TEMP_ABSENCE', 'Đang tạm vắng']];
const eventTypes = [['ARRIVAL', 'Chuyển đến'], ['DEPARTURE', 'Chuyển đi'],
  ['TEMP_STAY', 'Tạm trú'], ['TEMP_ABSENCE', 'Tạm vắng']];
const activeResident = (row) => !row.householdEndedOn && row.currentStatus !== 'DEPARTURE';
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const displayDate = (value) => value?.split('-').reverse().join('/') ?? '—';

export const residentColumns = [
  ['Mã nhân khẩu', (row) => row.code, 'identifier'],
  ['Họ và tên', (row) => row.fullName],
  ['Mã căn', (row) => row.apartmentCode, 'identifier'],
  ['Điện thoại', (row) => row.phone],
  ['Vai trò', (row) => labelOf(roles, row.role)],
  ['Loại cư trú', (row) => labelOf(types, row.residencyType)],
  ['Xác minh', (row) => <StatusBadge tone={{ PENDING: 'warning', VERIFIED: 'success' }[row.verificationStatus]}>
    {labelOf(verifications, row.verificationStatus)}</StatusBadge>],
  ['Tình trạng', (row) => <StatusBadge tone={{ ARRIVAL: 'success', TEMP_STAY: 'info', TEMP_ABSENCE: 'warning' }[row.currentStatus]}>
    {labelOf(statuses, row.currentStatus)}</StatusBadge>],
];

const filters = [
  { name: 'scope', label: 'Phạm vi', options: [['CURRENT', 'Hiện hành'], ['HISTORY', 'Lịch sử'], ['ALL', 'Tất cả']] },
  { name: 'currentStatus', label: 'Tình trạng cư trú', options: [['', 'Tất cả'], ...statuses] },
  { name: 'search', label: 'Mã nhân khẩu, họ tên hoặc điện thoại' },
  { name: 'apartmentCode', label: 'Mã căn hộ' },
  { name: 'role', label: 'Vai trò', options: [['', 'Tất cả'], ...roles] },
  { name: 'residencyType', label: 'Loại cư trú', options: [['', 'Tất cả'], ...types] },
  { name: 'verificationStatus', label: 'Xác minh', options: [['', 'Tất cả'], ...verifications] },
];

export default function Households({ preview = false }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'residents';
  const apartmentCode = params.get('apartmentCode') ?? '';
  const showRequestShortcut = !preview && tab !== 'requests';
  const { data: pendingRequests } = useApiData(showRequestShortcut
    ? '/resident-portal/admin/members?status=PENDING&size=1' : null);
  function switchTab(next) {
    setParams(apartmentCode ? { tab: next, apartmentCode } : { tab: next });
  }
  return <>
    <nav className="management-actions residency-tabs" aria-label="Quản lý cư trú">
      <button className={tab === 'residents' ? 'primary' : 'outline'} aria-pressed={tab === 'residents'}
        onClick={() => switchTab('residents')}>Nhân khẩu</button>
      <button className={tab === 'households' ? 'primary' : 'outline'} aria-pressed={tab === 'households'}
        onClick={() => switchTab('households')}>Hộ gia đình</button>
      {!preview && <button className={tab === 'requests' ? 'primary' : 'outline'} aria-pressed={tab === 'requests'}
        onClick={() => switchTab('requests')}>Chờ xác minh</button>}
    </nav>
    {showRequestShortcut && pendingRequests?.total > 0 && <section className="panel management">
      <div className="management-head">
        <div><h2>Yêu cầu thêm nhân khẩu</h2><p>{pendingRequests.total} yêu cầu từ chủ hộ đang chờ duyệt.</p></div>
        <button className="primary" onClick={() => switchTab('requests')}>Xem yêu cầu chờ duyệt</button>
      </div>
    </section>}
    {tab === 'requests' && !preview ? <ResidentReview member />
      : tab === 'households' ? <HouseholdList key={apartmentCode} apartmentCode={apartmentCode} />
      : <ResidentList key={apartmentCode} apartmentCode={apartmentCode} preview={preview} />}
  </>;
}

function ResidentList({ apartmentCode, preview }) {
  const [apartments, setApartments] = useState([]);
  const [apartmentsError, setApartmentsError] = useState('');
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [timeline, setTimeline] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api('/apartments/options', { signal: controller.signal }).then(setApartments).catch((problem) => {
      if (problem.name !== 'AbortError') setApartmentsError(problem.message);
    });
    return () => controller.abort();
  }, []);

  function fields(row) {
    const profile = [
      { name: 'fullName', label: 'Họ và tên', required: true, minLength: 3, maxLength: 150 },
      { name: 'phone', label: 'Điện thoại', type: 'tel', required: !row.id, minLength: 9, maxLength: 16,
        parse: (value) => value.trim() || null },
      { name: 'residencyType', label: 'Loại cư trú', required: !row.id,
        options: [['', row.id ? 'Giữ loại đang lưu' : 'Chọn loại cư trú'], ...types], parse: (value) => value || null },
    ];
    if (row.id) return profile;
    return [
      { name: 'apartmentCode', label: 'Căn hộ', required: true, defaultValue: apartmentCode,
        options: [['', 'Chọn căn hộ'], ...apartments.map((code) => [code, code])] },
      { name: 'householdLabel', label: 'Tên hộ nếu là hộ mới', maxLength: 150 },
      { name: 'householdStartedOn', label: 'Ngày bắt đầu nếu là hộ mới', type: 'date', parse: (value) => value || null },
      ...profile,
      { name: 'role', label: 'Vai trò', required: true, options: [['', 'Chọn vai trò'], ...roles] },
    ];
  }

  async function change(row, verify) {
    const action = verify ? 'xác minh' : 'xóa mềm';
    if (!window.confirm('Xác nhận ' + action + ' hồ sơ ' + row.fullName + '?'
      + (verify ? '' : ' Chỉ xóa mềm hồ sơ sai. Hãy ghi Chuyển đi nếu người này rời căn.'))) return;
    setNotice(null);
    setBusy(true);
    try {
      const path = '/residents/' + row.id;
      if (verify) {
        await sessionAction(path + '/verify');
      } else {
        await sessionAction(path, undefined, 'DELETE');
      }
      setNotice({ message: verify ? 'Đã xác minh hồ sơ.' : 'Đã xóa nhân khẩu.' });
      setVersion((value) => value + 1);
    } catch (problem) {
      setNotice({ message: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return <>
    {apartmentsError && <p className="notice" role="alert">Không tải được danh sách căn hộ. {apartmentsError}</p>}
    {notice && <p className={notice.error ? 'notice' : 'success'} role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    <Management refreshKey={version} title="Nhân khẩu" readOnly={preview}
      description={preview ? 'Tra cứu hồ sơ và biến động mô phỏng.' : 'Hồ sơ hiện hành, hồ sơ đã chuyển đi và lịch sử biến động.'}
      endpoint="/residents" filters={filters} initialQuery={apartmentCode ? { apartmentCode } : {}}
      columns={residentColumns} fields={fields} canEdit={(row) => !row.householdEndedOn}
      detail={[...residentColumns, ['Hộ gia đình', (row) => row.householdLabel]]}
      actions={(row) => <>
        <button className="outline" onClick={() => setTimeline(row)}>Biến động</button>
        {!preview && !row.householdEndedOn && row.verificationStatus === 'PENDING' && <button className="outline" disabled={busy} onClick={() => change(row, true)}>Xác minh</button>}
        {!preview && !row.householdEndedOn && <button className="outline" disabled={busy} onClick={() => change(row, false)}>Xóa mềm</button>}
      </>} />
    {timeline && <ResidencyTimeline key={timeline.id} row={timeline} readOnly={preview} onClose={() => setTimeline(null)}
      onChanged={() => setVersion((value) => value + 1)} />}
    <ResidentExport apartmentCode={apartmentCode} preview={preview} />
  </>;
}

function ResidencyTimeline({ row, onClose, onChanged, readOnly = false }) {
  const [type, setType] = useState('ARRIVAL');
  const [page, setPage] = useState(0);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [ended, setEnded] = useState(Boolean(row.householdEndedOn));
  const path = '/residents/' + row.id;
  const { data, error } = useApiData(path + '/residency-events?' + new URLSearchParams({ page, version }));
  const temporary = type === 'TEMP_STAY' || type === 'TEMP_ABSENCE';
  async function record(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    if (!window.confirm('Xác nhận ghi biến động ' + labelOf(eventTypes, type) + ' cho ' + row.fullName + '?')) return;
    setBusy(true);
    setMessage(null);
    try {
      await sessionAction(path + '/residency-events', { ...input, endOn: input.endOn || null });
      setPage(0);
      setVersion((value) => value + 1);
      onChanged();
      setMessage({ text: 'Đã ghi nhận biến động cư trú.' });
      if (type === 'DEPARTURE') {
        setEnded(Boolean((await api(path)).householdEndedOn));
        setType('ARRIVAL');
      }
    } catch (problem) {
      setMessage({ text: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }
  return <section className="panel management" aria-label="Lịch sử cư trú">
    <div className="management-head">
      <div><h2>Lịch sử cư trú · {row.fullName}</h2>
        <p>{row.apartmentCode} · {row.householdLabel} · {labelOf(statuses, data?.currentStatus ?? row.currentStatus)}</p>
      </div>
      <button className="outline" disabled={busy} onClick={onClose}>Đóng lịch sử</button>
    </div>
    {!readOnly && !ended && <form className="management-form" onSubmit={record}>
      <h3>Ghi biến động</h3>
      <div className="management-fields">
        <label>Loại biến động<select name="type" value={type} onChange={(e) => setType(e.target.value)}>
          {eventTypes.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Ngày bắt đầu<input type="date" name="startOn" required /></label>
        {temporary && <label>Ngày kết thúc<input type="date" name="endOn" required /></label>}
      </div>
      <button className="primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu biến động'}</button>
    </form>}
    {ended && <p>Hộ đã kết thúc. Bạn vẫn có thể xem lịch sử.</p>}
    {message && <p className={message.error ? 'notice' : 'success'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    {error ? <ErrorState>{error}</ErrorState> : !data ? <LoadingState>Đang tải lịch sử…</LoadingState>
      : data.items.length === 0 ? <EmptyState>Chưa có biến động được ghi nhận.</EmptyState> : <TableRegion label="Biến động cư trú">
        <table><thead><tr>{['Biến động', 'Bắt đầu', 'Kết thúc', 'Người ghi', 'Thời điểm ghi'].map((label) =>
          <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{data.items.map((event) => <tr key={event.id}>
            <td>{labelOf(eventTypes, event.type)}</td><td>{displayDate(event.startOn)}</td>
            <td>{displayDate(event.endOn)}</td><td>{event.recordedBy}</td>
            <td>{dateTime.format(new Date(event.recordedAt))}</td>
          </tr>)}</tbody>
        </table>
      </TableRegion>}
    {data?.total > data?.size && <div className="management-actions pagination">
      <button className="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button>
      <span>Trang {page + 1} / {Math.ceil(data.total / data.size)}</span>
      <button className="outline" disabled={(page + 1) * data.size >= data.total} onClick={() => setPage(page + 1)}>Trang sau</button>
    </div>}
  </section>;
}

const householdColumns = [
  ['Tên hộ', (row) => row.label], ['Công nợ hộ', (row) => formatMoney(row.balance), 'numeric'], ['Căn hộ', (row) => row.apartmentCode, 'identifier'], ['Chủ hộ', (row) => row.headName],
  ['Bắt đầu', (row) => displayDate(row.startedOn)], ['Kết thúc', (row) => displayDate(row.endedOn)],
  ['Trạng thái', (row) => <StatusBadge tone={row.endedOn ? 'neutral' : 'success'}>{row.endedOn ? 'Đã kết thúc' : 'Hiện hành'}</StatusBadge>],
];

function HouseholdList({ apartmentCode }) {
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);
  return <>
    <Management title="Hộ gia đình" description="Xem các hộ theo từng giai đoạn cư trú của căn và quản lý chủ hộ."
      endpoint="/households" readOnly columns={householdColumns} detail={householdColumns} refreshKey={version}
      initialQuery={apartmentCode ? { search: apartmentCode } : {}}
      filters={[{ name: 'search', label: 'Tên hộ hoặc mã căn' }, { name: 'active', label: 'Trạng thái',
        options: [['', 'Tất cả'], ['true', 'Hiện hành'], ['false', 'Đã kết thúc']] }]}
      actions={(row) => <button className="outline" onClick={() => setSelected(row)}>Thành viên</button>} />
    {selected && <HouseholdMembers key={selected.id} row={selected} close={() => setSelected(null)}
      onSaved={(updated) => { setSelected(updated); setVersion((value) => value + 1); }} />}
  </>;
}

function HouseholdMembers({ row, close, onSaved }) {
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  async function save(input, suffix, question) {
    if (!window.confirm(question)) return;
    setBusy(true);
    setMessage(null);
    try {
      onSaved(await sessionAction('/households/' + row.id + suffix, input, 'PATCH'));
      setVersion((value) => value + 1);
      setMessage({ text: 'Đã cập nhật hộ gia đình.' });
    } catch (problem) {
      setMessage({ text: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }
  return <>
    <section className="panel management">
      <div className="management-head"><div><h2>{row.label} · {row.apartmentCode}</h2>
        <p>Chủ hộ hiện hành: {row.headName ?? 'Chưa chỉ định'}</p>
        <p>Công nợ hộ {formatMoney(row.balance)} · <Link to={'/khoan-phai-thu?householdId=' + row.id}>Xem khoản phải thu của hộ</Link></p></div>
        <button className="outline" disabled={busy} onClick={close}>Đóng thành viên</button>
      </div>
      {!row.endedOn && <form className="management-filters" key={row.label} onSubmit={(event) => {
        event.preventDefault();
        save(Object.fromEntries(new FormData(event.currentTarget)), '', 'Xác nhận đổi tên hộ?');
      }}>
        <label>Tên hộ<input name="label" defaultValue={row.label} required maxLength={150} /></label>
        <button className="primary" disabled={busy}>Lưu tên hộ</button>
      </form>}
      {message && <p className={message.error ? 'notice' : 'success'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
    </section>
    <Management title="Thành viên của hộ" heading="h2" endpoint="/residents" readOnly columns={residentColumns}
      refreshKey={version} initialQuery={{ householdId: row.id, scope: 'ALL' }}
      actions={row.endedOn ? undefined : (resident) => activeResident(resident) && resident.role !== 'HEAD' &&
        <button className="outline" disabled={busy} onClick={() => save({ residentId: resident.id }, '/head',
          'Chọn ' + resident.fullName + ' làm chủ hộ?')}>Đặt làm chủ hộ</button>} />
  </>;
}

function ResidentExport({ apartmentCode, preview }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function download(event) {
    event.preventDefault();
    const params = new URLSearchParams([...new FormData(event.currentTarget)].filter(([, value]) => value.trim()));
    if (!params.size) {
      setMessage('Chọn mã căn hoặc trạng thái cư trú trước khi xuất.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      let blob;
      if (preview) {
        const { csv } = await api('/residents/export?' + params);
        blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
      } else {
        const response = await fetch('/api/v1/residents/export?' + params);
        if (!response.ok) {
          const error = await response.json().catch(() => null);
          throw new Error(error?.message ?? 'Không thể xuất danh sách cư trú.');
        }
        blob = await response.blob();
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = preview ? 'bluemoon-preview-cu-tru.csv' : 'bluemoon-cu-tru.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (problem) {
      setMessage(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return <section className="panel management" aria-label="Xuất danh sách cư trú">
    <h2>Xuất danh sách cư trú</h2>
    <form className="management-filters" onSubmit={download}>
      <label>Mã căn<input name="apartmentCode" defaultValue={apartmentCode} maxLength={32} /></label>
      <label>Trạng thái cư trú<select name="currentStatus"><option value="">Tất cả</option>
        {statuses.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button className="outline" disabled={busy}>Tải CSV</button>
    </form>
    {message && <p className="notice" role="alert">{message}</p>}
  </section>;
}
