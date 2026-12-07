const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function money(value) {
  return value == null ? '—' : currency.format(BigInt(String(value).replace(/\.0+$/, '')));
}

export function MetricList({ entries, variant }) {
  return <dl className={variant ? 'collection-summary summary-' + variant : 'collection-summary'}>
    {entries.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function FeeSummary({ data, variant }) {
  return <MetricList variant={variant} entries={[
    ['Phải thu', money(data.amount)], ['Đã thu', money(data.paid)], ['Còn lại', money(data.balance)],
    ['Tỷ lệ thu', percent.format(data.rate) + '%'],
  ]} />;
}

export function ResidencySummary({ data }) {
  return <MetricList entries={[
    ['Tổng căn', data.apartments], ['Đang ở', data.occupied], ['Còn trống', data.vacant],
    ['Căn cần rà soát', data.review], ['Nhân khẩu', data.residents], ['Thường trú', data.permanent],
    ['Tạm trú', data.temporary], ['Đã xác minh', data.verified], ['Chờ xác minh', data.pending],
    ['Thiếu thông tin xác minh', data.unclassified],
    ['Đợt tạm trú hiệu lực', data.temporaryStay], ['Đợt tạm vắng hiệu lực', data.temporaryAbsence],
  ]} />;
}
