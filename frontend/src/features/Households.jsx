import { useEffect, useState } from 'react';
import Management from '../components/Management';
import { api, sessionAction } from '../api/client';

const roles = [['HEAD', 'Chủ hộ'], ['MEMBER', 'Thành viên'], ['TENANT', 'Người thuê']];
const types = [['PERMANENT', 'Thường trú'], ['TEMPORARY', 'Tạm trú']];
const verifications = [['PENDING', 'Chờ xác minh'], ['VERIFIED', 'Đã xác minh']];
const labelOf = (choices, value) => choices.find(([key]) => key === value)?.[1] ?? 'Chưa ghi nhận';

export const residentColumns = [
  ['Mã nhân khẩu', (row) => row.code],
  ['Họ và tên', (row) => row.fullName],
  ['Mã căn', (row) => row.apartmentCode],
  ['Điện thoại', (row) => row.phone],
  ['Vai trò', (row) => labelOf(roles, row.role)],
  ['Loại cư trú', (row) => labelOf(types, row.residencyType)],
  ['Xác minh', (row) => labelOf(verifications, row.verificationStatus)],
];

const filters = [
  { name: 'search', label: 'Mã nhân khẩu, họ tên hoặc điện thoại' },
  { name: 'apartmentCode', label: 'Mã căn hộ' },
  { name: 'role', label: 'Vai trò', options: [['', 'Tất cả'], ...roles] },
  { name: 'residencyType', label: 'Loại cư trú', options: [['', 'Tất cả'], ...types] },
  { name: 'verificationStatus', label: 'Xác minh', options: [['', 'Tất cả'], ...verifications] },
];

export default function Households() {
  const [apartments, setApartments] = useState([]);
  const [apartmentsError, setApartmentsError] = useState('');
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api('/apartments/options', { signal: controller.signal }).then(setApartments).catch((problem) => {
      if (problem.name !== 'AbortError') setApartmentsError(problem.message);
    });
    return () => controller.abort();
  }, []);

  function fields() {
    return [
      { name: 'apartmentCode', label: 'Căn hộ', required: true,
        options: [['', 'Chọn căn hộ'], ...apartments.map((code) => [code, code])] },
      { name: 'fullName', label: 'Họ và tên', required: true, minLength: 3, maxLength: 150 },
      { name: 'phone', label: 'Điện thoại', type: 'tel', required: true, minLength: 9, maxLength: 16 },
      { name: 'role', label: 'Vai trò', required: true, options: [['', 'Chọn vai trò'], ...roles] },
      { name: 'residencyType', label: 'Loại cư trú', required: true, options: [['', 'Chọn loại cư trú'], ...types] },
    ];
  }

  async function change(row, verify) {
    const action = verify ? 'xác minh' : 'xóa';
    if (!window.confirm('Xác nhận ' + action + ' hồ sơ ' + row.fullName + '?')) return;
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
    <Management key={version} title="Nhân khẩu" description="Quản lý và xác minh nhân khẩu đang gắn với căn hộ."
      endpoint="/residents" filters={filters} columns={residentColumns} fields={fields} detail={residentColumns} createOnly
      actions={(row) => <>
        {row.verificationStatus === 'PENDING' && <button className="outline" disabled={busy} onClick={() => change(row, true)}>Xác minh</button>}
        <button className="outline" disabled={busy} onClick={() => change(row, false)}>Xóa</button>
      </>} />
  </>;
}
