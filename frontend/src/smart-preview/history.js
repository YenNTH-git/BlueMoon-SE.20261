import { scopedReceipts } from './billing';
import { chargeView, page, vietnamDay } from './data';
import { fail } from './store';
import { previewCsv } from './csv';

export function historyRequest({ state, user, method, segments, url }) {
  if (method !== 'GET') fail(405, 'Lịch sử giao dịch chỉ cho phép đọc.');
  const [, id, view] = segments;
  const params = url.searchParams;
  const { ledger } = state;
  const accessible = scopedReceipts(state, user);
  if (id && id !== 'export') {
    const payment = accessible.find((row) => row.id === id);
    if (!payment) fail(404, 'Không tìm thấy giao dịch trong phạm vi được phép.');
    if (view === 'receipt') {
      if (user.role !== 'CASHIER') fail(403, 'Phiếu thu dành cho thủ quỹ.');
      return payment;
    }
    const charge = ledger.charges.find((row) => row.id === payment.chargeId);
    return { payment, charge: charge && chargeView(charge, ledger),
      history: page(accessible.filter((row) => payment.chargeId ? row.chargeId === payment.chargeId :
        row.campaignId === payment.campaignId && row.apartmentId === payment.apartmentId), params) };
  }
  const search = (params.get('search') ?? '').trim().toLocaleLowerCase('vi-VN');
  const rows = accessible.filter((row) => {
    const day = vietnamDay(row.receivedAt);
    const tower = state.housing.apartments.find((apartment) => apartment.id === row.apartmentId)?.tower;
    return (!params.get('kind') || params.get('kind') === row.kind) &&
      (!params.get('method') || params.get('method') === row.method) &&
      (!params.get('tower') || params.get('tower') === tower) &&
      (!params.get('apartmentCode') || params.get('apartmentCode') === row.apartmentCode) &&
      (!params.get('from') || day >= params.get('from')) && (!params.get('to') || day <= params.get('to')) &&
      [row.shortCode, row.receiptCode, row.apartmentCode, row.payerName, row.content].join(' ').toLocaleLowerCase('vi-VN').includes(search);
  });
  if (id === 'export') return previewCsv([
    ['Mã phiếu', 'Căn', 'Kỳ', 'Nội dung', 'Số tiền', 'Thời điểm'],
    ...rows.map((row) => [row.shortCode || row.receiptCode, row.apartmentCode, row.month, row.content, row.amount, row.receivedAt]),
  ]);
  return page(rows, params);
}
