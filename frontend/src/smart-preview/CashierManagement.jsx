import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Field } from '../components/Management';
import { EmptyState, ErrorState, LoadingState, StatusBadge, TableRegion } from '../components/Surface';
import { sessionAction } from '../api/client';
import useApiData from '../api/useApiData';
import { confirmPassword, newPassword } from '../features/AccountPassword';

const tabs = [['all', 'Tất cả thủ quỹ'], ['PENDING', 'Chờ duyệt'], ['ACTIVE', 'Hoạt động'],
  ['LOCKED', 'Bị khóa'], ['REJECTED', 'Đã từ chối']];
const statusLabels = { PENDING: 'Chờ duyệt', ACTIVE: 'Hoạt động', LOCKED: 'Bị khóa', REJECTED: 'Đã từ chối' };
const actions = { approve: 'Phê duyệt', reject: 'Từ chối', assign: 'Lưu phân công', lock: 'Khóa',
  unlock: 'Mở khóa', reset: 'Đặt lại mật khẩu', remove: 'Xóa mềm' };
const date = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const towerLabel = (ids, towers) => ids.map((id) => towers.find((tower) => tower.id === id)?.name ?? id).join(', ');

export default function CashierManagement() {
  const [params, setParams] = useSearchParams();
  const selected = tabs.some(([key]) => key === params.get('status')) ? params.get('status') : 'all';
  const [search, setSearch] = useState('');
  const [current, setCurrent] = useState(null);
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const heading = useRef(null);
  const { data, error } = useApiData('/smart/cashiers?revision=' + revision);
  const rows = data ? [...data.requests, ...data.accounts].filter((row) => row.status !== 'DELETED' &&
    (selected === 'all' || row.status === selected) &&
    (row.displayName + ' ' + row.login).toLocaleLowerCase('vi-VN').includes(search.trim().toLocaleLowerCase('vi-VN'))) : [];
  function saved(action) {
    setMessage('Đã cập nhật · ' + actions[action]);
    setCurrent(null);
    setRevision((value) => value + 1);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <section className="panel management">
    <div className="management-head"><h1 ref={heading} tabIndex={-1}>Quản lý thủ quỹ</h1></div>
    <nav className="management-actions residency-tabs" aria-label="Trạng thái thủ quỹ">
      {tabs.map(([key, label]) => <button key={key} className={key === selected ? 'primary' : 'outline'}
        aria-pressed={key === selected} onClick={() => setParams(key === 'all' ? {} : { status: key })}>{label}</button>)}
    </nav>
    <div className="management-filters"><label>Tìm theo họ tên hoặc username
      <input value={search} type="search" onChange={(event) => setSearch(event.target.value)} /></label></div>
    {message && <p className="success" role="status">{message}</p>}
    {error ? <ErrorState onRetry={() => setRevision((value) => value + 1)}>{error}</ErrorState> : !data ?
      <LoadingState>Đang tải danh sách thủ quỹ…</LoadingState> : rows.length ?
      <TableRegion label="Danh sách thủ quỹ"><table>
        <thead><tr>{['Họ tên', 'Username', 'Điện thoại', 'Email', 'Tòa', 'Thời điểm', 'Trạng thái', 'Thao tác']
          .map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td>{row.displayName}</td><td>{row.login}</td><td>{row.phone ?? '—'}</td><td>{row.email ?? row.contact ?? '—'}</td>
          <td>{towerLabel(row.towerIds ?? [row.towerId], data.towers)}</td><td>{date.format(new Date(row.createdAt))}</td>
          <td><StatusBadge tone={{ ACTIVE: 'success', LOCKED: 'warning', PENDING: 'warning', REJECTED: 'danger' }[row.status]}>
            {statusLabels[row.status]}</StatusBadge></td>
          <td><button className="outline" onClick={() => setCurrent(row)} aria-label={'Chi tiết ' + row.login}>Chi tiết</button></td>
        </tr>)}</tbody>
      </table></TableRegion> : <EmptyState>Không có thủ quỹ hoặc yêu cầu phù hợp.</EmptyState>}
    {current && <CashierDialog row={current} towers={data.towers} close={() => setCurrent(null)} saved={saved} />}
  </section>;
}

function CashierDialog({ row, towers, close, saved }) {
  const dialog = useRef(null);
  const [action, setAction] = useState('');
  const [chosen, setChosen] = useState(row.towerIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  async function submit(event) {
    event.preventDefault();
    const input = { ...Object.fromEntries(new FormData(event.currentTarget)), towerIds: chosen };
    setError('');
    setBusy(true);
    try {
      await sessionAction('/smart/cashiers/' + row.id + '/' + action, input);
      saved(action);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  const options = row.status === 'PENDING' ? ['approve', 'reject'] : row.status === 'REJECTED' ? [] :
    ['assign', 'reset', row.status === 'ACTIVE' ? 'lock' : 'unlock', 'remove'];
  const needsTowers = action === 'approve' || action === 'assign';
  return <dialog className="panel management smart-dialog" ref={dialog} aria-labelledby="cashier-dialog-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <div className="management-head">
      <h2 id="cashier-dialog-title">{row.displayName}</h2>
      <button className="outline" disabled={busy} onClick={close} autoFocus>Đóng</button>
    </div>
    <p>{row.login} · {statusLabels[row.status]}</p>
    <p>{[row.phone, row.email ?? row.contact].filter(Boolean).join(' · ')}</p>
    <p>{row.towerIds ? 'Phụ trách' : 'Tòa đề xuất'}: {towerLabel(row.towerIds ?? [row.towerId], towers)}</p>
    {row.note && <p>Ghi chú: {row.note}</p>}
    {row.reason && <p>Lý do: {row.reason}</p>}
    {options.length > 0 && <div className="management-actions smart-action-row">
      {options.map((key) => <button key={key} type="button" disabled={busy} aria-pressed={action === key}
        className={action === key ? 'primary' : 'outline'} onClick={() => { setAction(key); setError(''); }}>
        {key === 'assign' ? 'Thay đổi phân công' : actions[key]}
      </button>)}
    </div>}
    {action && <form className="management-form" onSubmit={submit}>
      {needsTowers && <fieldset><legend>Tòa nhà phụ trách</legend>{towers.map(({ id, name }) =>
        <label key={id}><input type="checkbox" checked={chosen.includes(id)} onChange={() =>
          setChosen((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])} /> {name}</label>
      )}</fieldset>}
      {action === 'reject' && <label>Lý do từ chối<textarea name="reason" required maxLength={500} rows={3} /></label>}
      {action === 'reset' && <><Field field={newPassword} /><Field field={confirmPassword} /></>}
      {error && <ErrorState>{error}</ErrorState>}
      <button className="primary" disabled={busy || (needsTowers && !chosen.length)}>
        {busy ? 'Đang xử lý…' : 'Xác nhận ' + actions[action].toLocaleLowerCase('vi-VN')}
      </button>
    </form>}
  </dialog>;
}
