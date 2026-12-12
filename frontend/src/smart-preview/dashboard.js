import { scopedCharges, scopedReceipts } from './billing';
import { currentMonth, page, totals, vietnamDay } from './data';
import { canVisit } from './housing';
import { fail, towers } from './store';
import { previewCsv } from './csv';

export function dashboardRequest({ state, user, url }) {
  const { housing, ledger } = state;
  const filter = url.searchParams;
  const tower = filter.get('tower');
  const month = filter.get('month') || currentMonth();
  const apartments = housing.apartments.filter((row) => canVisit(user, row) && (!tower || row.tower === tower));
  const apartmentIds = new Set(apartments.map((row) => row.id));
  const charges = scopedCharges(state, user, new URLSearchParams(tower ? { tower } : {}));
  const receipts = scopedReceipts(state, user).filter((row) => apartmentIds.has(row.apartmentId));
  const recent = receipts.slice(0, 5);
  const today = vietnamDay();
  const openFunds = ledger.campaigns.filter((row) => row.status === 'OPEN').length;
  const fees = totals(charges.filter((row) => row.month === month));
  const residents = housing.residents.filter((row) => apartments.some((apartment) => apartment.householdId === row.householdId));
  const residency = {
    apartments: apartments.length, occupied: apartments.filter((row) => row.status === 'OCCUPIED').length,
    vacant: apartments.filter((row) => row.status === 'VACANT').length, review: apartments.filter((row) => row.status === 'REVIEW').length,
    residents: residents.length, permanent: residents.filter((row) => row.residencyType === 'PERMANENT').length,
    temporary: residents.filter((row) => row.residencyType === 'TEMPORARY').length,
    pending: residents.filter((row) => row.verificationStatus === 'PENDING').length,
    verified: residents.filter((row) => row.verificationStatus === 'VERIFIED').length,
    unclassified: 0, temporaryStay: 0, temporaryAbsence: 0,
  };
  if (url.pathname.startsWith('/reports/')) {
    if (user.role !== 'ADMIN') fail(403, 'Báo cáo yêu cầu quyền Ban quản trị.');
    if (url.pathname.endsWith('/export')) {
      const kind = filter.get('kind');
      if (kind === 'RESIDENCY') return previewCsv([['Chỉ số', 'Số lượng'], ...Object.entries(residency)]);
      if (kind === 'CAMPAIGNS') return previewCsv([['Quỹ', 'Mục tiêu', 'Đã nhận'], ...ledger.campaigns.map((row) => [
        row.title, row.target, receipts.filter((item) => item.campaignId === row.id && !item.reversed)
          .reduce((sum, item) => sum + BigInt(item.amount), 0n),
      ])]);
      return previewCsv([['Tháng', 'Căn hộ', 'Phí', 'Phải thu', 'Đã thu', 'Còn lại'],
        ...scopedCharges(state, user, filter).map((row) => [row.month, row.apartmentCode, row.feeName, row.amount, row.paid, row.balance])]);
    }
    if (url.pathname.endsWith('/residency')) return residency;
    if (url.pathname.endsWith('/campaigns')) return ledger.campaigns.map((row) => {
      const contributions = receipts.filter((receipt) => receipt.campaignId === row.id && !receipt.reversed);
      return { ...row, received: String(contributions.reduce((sum, receipt) => sum + BigInt(receipt.amount), 0n)),
        transactions: contributions.length };
    });
    if (url.pathname.endsWith('/fees')) {
      const filtered = scopedCharges(state, user, filter);
      return { totals: totals(filtered), detail: page(filtered, filter) };
    }
    fail(404, 'Báo cáo này chưa có trong preview.');
  }
  if (user.role === 'ADMIN') {
    const grouped = towers.map(({ id, name }) => {
      const rows = scopedCharges(state, user, new URLSearchParams({ tower: id, month }));
      return { id, name, ...totals(rows) };
    });
    return { month, fees, residency, recent, openFunds, towers: towers.length, byTower: grouped,
      pendingCashiers: state.requests.filter((row) => row.status === 'PENDING').length,
      monthly: ledger.periods.toSorted((a, b) => a.month.localeCompare(b.month)).slice(-12).map((period) => ({
        month: period.month, totals: totals(charges.filter((row) => row.month === period.month)),
      })) };
  }
  const personal = receipts.filter((row) => row.collectorId === user.id && !row.reversed && vietnamDay(row.receivedAt) === today);
  const sum = (kind) => String(personal.filter((row) => row.kind === kind).reduce((value, row) => value + BigInt(row.amount), 0n));
  const scope = totals(charges);
  return {
    feeToday: sum('FEE'), contributionToday: sum('CONTRIBUTION'), transactionCount: personal.length, openFunds,
    debtorCount: new Set(charges.filter((row) => row.paymentStatus !== 'PAID').map((row) => row.apartmentId)).size,
    balance: scope.balance, scope, recent,
  };
}
