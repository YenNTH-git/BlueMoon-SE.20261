import Management from '../components/Management';

const options = [['ARRIVAL', 'Đến cư trú'], ['DEPARTURE', 'Rời đi'], ['TEMP_STAY', 'Tạm trú'], ['TEMP_ABSENCE', 'Tạm vắng']];
const label = (value) => options.find(([key]) => key === value)?.[1] ?? 'Có hồ sơ';
const fields = () => [
  { name: 'type', label: 'Loại biến động', options, defaultValue: 'ARRIVAL' },
  { name: 'startOn', label: 'Ngày hiệu lực', type: 'date', required: true },
  { name: 'endOn', label: 'Ngày kết thúc (đợt tạm thời)', type: 'date', parse: (value) => value || null },
];
const columns = [['Loại biến động', (row) => label(row.type)], ['Ngày hiệu lực', (row) => row.startOn],
  ['Ngày kết thúc', (row) => row.endOn]];

export default function ResidencyEvents({ resident, onClose }) {
  const endpoint = '/residents/' + resident.id + '/residency-events';
  return <>
    <button className="outline" onClick={onClose}>Đóng lịch sử cư trú</button>
    <Management title={'Biến động cư trú · ' + resident.fullName}
      description="Ghi biến động theo thứ tự ngày hiệu lực. Đợt tạm thời cần ngày kết thúc."
      endpoint={endpoint} columns={columns} fields={fields} createOnly
      renderSummary={(result) => <p>Trạng thái hiện tại <strong>{label(result.currentStatus)}</strong></p>} />
  </>;
}
