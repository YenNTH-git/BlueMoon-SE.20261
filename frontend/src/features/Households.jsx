import { useState } from 'react';
import Management from '../components/Management';
import ResidencyEvents from './ResidencyEvents';
import { sessionAction } from '../api/client';

const apartmentCode = { name: 'apartmentCode', label: 'Mã căn hộ' };
const name = { name: 'fullName', label: 'Họ và tên', required: true, maxLength: 150 };
const householdFields = () => [
  { ...apartmentCode, maxLength: 32, required: true },
  { name: 'label', label: 'Tên hộ', required: true, maxLength: 150 },
  { name: 'startedOn', label: 'Ngày bắt đầu', type: 'date', required: true },
];
const householdColumns = [
  ['Hộ gia đình', (row) => row.label], ['Mã căn', (row) => row.apartmentCode],
  ['Ngày bắt đầu', (row) => row.startedOn], ['Chủ hộ', (row) => row.headName],
];
const residentColumns = [
  ['Họ và tên', (row) => row.fullName], ['Hộ gia đình', (row) => row.householdLabel],
  ['Mã căn', (row) => row.apartmentCode], ['Vai trò trong hộ', (row) => row.head ? 'Chủ hộ' : 'Thành viên'],
];

export default function Households() {
  const [selected, setSelected] = useState(null);
  const [resident, setResident] = useState(null);
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  async function setHead(row) {
    if (!window.confirm('Xác nhận đặt người này làm chủ hộ?')) return;
    setBusy(true);
    try {
      await sessionAction('/households/' + selected.id + '/head', { residentId: row.id }, 'PATCH');
      setNotice({ message: 'Đã cập nhật chủ hộ.' });
      setVersion(value => value + 1);
    } catch (problem) {
      setNotice({ message: problem.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return <>
    {notice && <p className="notice" role={notice.error ? 'alert' : 'status'}>{notice.message}</p>}
    <Management key={'households-' + version} title="Hộ gia đình" description="Liên kết hộ gia đình với căn hộ và quản lý chủ hộ."
      endpoint="/households" filters={[apartmentCode]} columns={householdColumns} fields={householdFields} createOnly
      actions={row => <button className="outline" onClick={() => { setSelected(row); setResident(null); setNotice(null); }}>Thành viên</button>} />
    {selected ? <Management key={selected.id + '-' + version} title={'Nhân khẩu · ' + selected.label}
      description={'Căn hộ ' + selected.apartmentCode} endpoint={'/households/' + selected.id + '/residents'}
      filters={[{ ...name, required: false }]} columns={residentColumns} fields={() => [name]}
      actions={row => <>
        {!row.head && <button className="outline" disabled={busy} onClick={() => setHead(row)}>Đặt làm chủ hộ</button>}
        <button className="outline" onClick={() => setResident(row)}>Biến động cư trú</button>
      </>} />
      : <Management title="Nhân khẩu" description="Chọn hộ để thêm hoặc cập nhật nhân khẩu."
        endpoint="/residents" filters={[{ ...name, required: false }, apartmentCode]} columns={residentColumns} readOnly />}
    {resident && <ResidencyEvents key={resident.id} resident={resident} onClose={() => setResident(null)} />}
    {selected && <button className="outline" onClick={() => { setSelected(null); setResident(null); setNotice(null); }}>Xem tất cả nhân khẩu</button>}
  </>;
}
