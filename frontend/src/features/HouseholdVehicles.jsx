import Management from '../components/Management';

const vehicleTypes = [['MOTORBIKE', 'Xe máy'], ['CAR', 'Ô tô']];
const columns = [
  ['Căn hộ', (row) => row.apartmentCode],
  ['Chủ hộ lúc đăng ký', (row) => row.headName],
  ['Loại xe', (row) => vehicleTypes.find(([type]) => type === row.vehicleType)?.[1]],
  ['Biển số', (row) => row.plate],
];
const apartmentCode = { name: 'apartmentCode', label: 'Mã căn hộ', maxLength: 32 };
const fields = () => [
  { ...apartmentCode, required: true },
  { name: 'vehicleType', label: 'Loại xe', options: [['', 'Chọn loại xe'], ...vehicleTypes], required: true },
  { name: 'plate', label: 'Biển số', maxLength: 40, required: true },
];

export default function HouseholdVehicles() {
  return <Management title="Đăng ký xe"
    description="Nhập mã căn đang có chủ hộ, loại xe và biển số. Hệ thống gắn xe vào hộ hiện hành."
    endpoint="/household-vehicles" columns={columns} fields={fields} filters={[apartmentCode]} createOnly />;
}
