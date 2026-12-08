export const currentMonth = () => vietnamDay().slice(0, 7);
export const vietnamDay = (value = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' }).format(new Date(value));

export function initialHousing() {
  return {
    apartments: [
      { id: '101', code: 'A-0101', tower: 'A', floor: 1, areaM2: '72', status: 'OCCUPIED', householdId: '201' },
      { id: '102', code: 'A-0202', tower: 'A', floor: 2, areaM2: '65', status: 'VACANT' },
      { id: '103', code: 'B-0301', tower: 'B', floor: 3, areaM2: '84', status: 'OCCUPIED', householdId: '203' },
      { id: '104', code: 'B-0402', tower: 'B', floor: 4, areaM2: '62', status: 'REVIEW' },
    ],
    households: [
      { id: '201', label: 'Hộ mẫu A-0101', apartmentCode: 'A-0101', startedOn: '2024-01-14' },
      { id: '203', label: 'Hộ mẫu B-0301', apartmentCode: 'B-0301', startedOn: '2025-03-08' },
    ],
    residents: [
      { id: '301', fullName: 'Nguyễn Minh Lâm', birthYear: 1984, role: 'HEAD', relationship: 'Chủ hộ', householdId: '201', apartmentCode: 'A-0101', arrivedOn: '2024-01-14' },
      { id: '302', fullName: 'Phạm Thanh Mai', birthYear: 1987, role: 'MEMBER', relationship: 'Vợ/chồng', householdId: '201', apartmentCode: 'A-0101', arrivedOn: '2024-01-14' },
      { id: '303', fullName: 'Nguyễn Minh An', birthYear: 2013, role: 'MEMBER', householdId: '201', apartmentCode: 'A-0101', arrivedOn: '2024-01-14' },
      { id: '304', fullName: 'Trần Hải Nam', birthYear: 1990, role: 'HEAD', relationship: 'Chủ hộ', householdId: '203', apartmentCode: 'B-0301', arrivedOn: '2025-03-08' },
    ].map((row) => ({ ...row, code: 'NK-' + row.id, currentStatus: 'ARRIVAL', residencyType: 'PERMANENT', verificationStatus: 'VERIFIED' })),
  };
}

export function initialLedger(housing) {
  const month = currentMonth();
  const fees = [
    { id: '41', code: 'DV', name: 'Phí dịch vụ', unit: 'm²', calculationType: 'AREA', unitPrice: '7500' },
    { id: '42', code: 'QL', name: 'Phí quản lý', unit: 'căn', calculationType: 'FLAT', unitPrice: '120000' },
  ].map((fee) => ({ ...fee, active: true, nature: 'MANDATORY', effectiveMonth: '2024-01', description: fee.name }));
  const periods = [2, 1, 0].map((offset) => {
    const [year, value] = month.split('-').map(Number);
    return { id: String(51 + offset), month: new Date(Date.UTC(year, value - 1 - offset, 1)).toISOString().slice(0, 7),
      status: 'FINALIZED', revision: 1 };
  });
  const charges = periods.flatMap((period) => makeCharges(period, housing, fees));
  const receipts = periods.flatMap((period, index) => charges.filter((row) => row.month === period.month && row.feeTypeId === '41')
    .map((row, apartmentIndex) => ({
      id: 'old-' + row.id, receiptCode: 'PT' + period.month.slice(2).replace('-', '') + '-000' + (apartmentIndex + 1),
      kind: 'FEE', chargeId: row.id, apartmentId: row.apartmentId, apartmentCode: row.apartmentCode,
      payerName: row.headName, content: row.feeName, month: row.month, method: 'TRANSFER',
      amount: String(BigInt(row.amount) * BigInt(7 - index * 2) / 10n), receivedAt: period.month + '-01T02:00:00Z',
      collector: 'Thủ quỹ mẫu', collectorId: 'history',
    })));
  return { fees, periods, charges, receipts, operations: {}, campaigns: [
    { id: '61', title: 'Cải tạo khu sinh hoạt', purpose: 'Bổ sung thiết bị dùng chung', target: '8000000', status: 'OPEN', endOn: null },
  ] };
}

export function makeCharges(period, housing, fees) {
  return housing.apartments.filter((row) => row.householdId && row.status === 'OCCUPIED').flatMap((row) =>
    fees.filter((fee) => fee.active && fee.effectiveMonth <= period.month).map((fee) => {
      const quantity = fee.calculationType === 'AREA' ? row.areaM2 : '1';
      const [whole, fractional = ''] = String(quantity).split('.');
      const scaled = BigInt(whole + fractional.padEnd(2, '0').slice(0, 2));
      const amount = String((scaled * BigInt(fee.unitPrice) + 50n) / 100n);
      return {
        id: [period.id, row.id, fee.id].join('-'), periodId: period.id, feeTypeId: fee.id, feeName: fee.name,
        apartmentId: row.id, apartmentCode: row.code, tower: row.tower, householdId: row.householdId,
        householdLabel: housing.households.find((household) => household.id === row.householdId)?.label,
        headName: housing.residents.find((member) => member.householdId === row.householdId && member.role === 'HEAD')?.fullName,
        month: period.month, amount, quantity, areaM2: row.areaM2, unit: fee.unit, unitPrice: fee.unitPrice,
      };
    }));
}

export function chargeView(row, ledger) {
  const paid = ledger.receipts.filter((receipt) => receipt.chargeId === row.id && !receipt.reversed)
    .reduce((total, receipt) => total + BigInt(receipt.amount), 0n);
  const balance = BigInt(row.amount) - paid;
  return { ...row, paid: String(paid), balance: String(balance),
    paymentStatus: balance === 0n ? 'PAID' : paid === 0n ? 'UNPAID' : 'PARTIAL' };
}

export function totals(rows) {
  const sum = (key) => rows.reduce((amount, row) => amount + BigInt(row[key]), 0n);
  const amount = sum('amount');
  const paid = sum('paid');
  return { amount: String(amount), paid: String(paid), balance: String(amount - paid),
    rate: amount > 0n ? Number((paid * 10000n + amount / 2n) / amount) / 100 : 0 };
}

export function page(items, params) {
  const index = Math.max(0, Number(params.get('page')) || 0);
  const size = Math.max(1, Math.min(100, Number(params.get('size')) || 20));
  return { items: items.slice(index * size, (index + 1) * size), page: index, size, total: items.length };
}
