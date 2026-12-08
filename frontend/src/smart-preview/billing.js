import { chargeView, currentMonth, makeCharges, page, totals, vietnamDay } from './data';
import { apartmentFor, canVisit } from './housing';
import { fail, now, save } from './store';
import { previewCsv } from './csv';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const integer = /^[0-9]{1,18}$/;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const admin = (user) => { if (user.role !== 'ADMIN') fail(403, 'Thao tác cần quyền Ban quản trị.'); };
const cashier = (user) => { if (user.role !== 'CASHIER') fail(403, 'Thao tác cần quyền Thủ quỹ.'); };

export function scopedCharges(state, user, params = new URLSearchParams()) {
  return state.ledger.charges.filter((row) => canVisit(user, state.housing.apartments.find((item) => item.id === row.apartmentId)) &&
    ['apartmentCode', 'householdId', 'month', 'feeTypeId', 'tower'].every((name) => {
      const value = params.get(name);
      return !value || (name === 'apartmentCode' ? row[name].toUpperCase().includes(value.toUpperCase()) : row[name] === value);
    })).map((row) => chargeView(row, state.ledger)).filter((row) =>
    !params.get('paymentStatus') || row.paymentStatus === params.get('paymentStatus'));
}

export function scopedReceipts(state, user) {
  return state.ledger.receipts.filter((row) => canVisit(user, state.housing.apartments.find((item) => item.id === row.apartmentId)))
    .toSorted((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

function commitPayment({ state, user, input, headers }, row, campaign) {
  cashier(user);
  if (headers?.['X-Payment-Account'] !== user.accountId) fail(403, 'Phiên thu đã thay đổi.');
  const key = headers?.['Idempotency-Key'];
  if (!uuid.test(key ?? '')) fail(400, 'Mã thao tác không hợp lệ.', undefined, 'VALIDATION_ERROR');
  const { ledger } = state;
  const endpoint = row ? 'charge/' + row.id : 'campaign/' + campaign.id;
  const requestIdentity = JSON.stringify([endpoint, input]);
  const previous = ledger.operations[key];
  if (previous) {
    if (previous.userId !== user.id || previous.identity !== requestIdentity || !previous.receipt) fail(409, 'Mã thao tác đã được sử dụng.');
    return previous.receipt;
  }
  if (!integer.test(input.amount ?? '') || BigInt(input.amount) < 1n ||
      !input.payerName?.trim() || !['CASH', 'TRANSFER'].includes(input.method)) fail(400, 'Thông tin thu chưa hợp lệ.', undefined, 'VALIDATION_ERROR');
  if (row && BigInt(input.amount) > BigInt(chargeView(row, ledger).balance)) {
    fail(409, 'Số tiền thực nhận vượt số còn phải thu.', undefined, 'AMOUNT_EXCEEDS_BALANCE');
  }
  if (campaign && campaign.status !== 'OPEN') fail(409, 'Quỹ đã đóng.', undefined, 'CAMPAIGN_NOT_OPEN');
  const apartment = apartmentFor(state, user, row?.apartmentId ?? String(input.apartmentId));
  if (!apartment.householdId) fail(400, 'Căn hộ chưa có hộ hiện hành.', undefined, 'APARTMENT_NOT_FOUND');
  const receivedAt = now();
  const month = row?.month ?? vietnamDay(receivedAt).slice(0, 7);
  const prefix = (row ? 'PT' : 'DG') + vietnamDay(receivedAt).slice(2, 7).replace('-', '') + '-';
  const sequence = ledger.receipts.reduce((last, receipt) => {
    const code = receipt.shortCode || receipt.receiptCode;
    return code.startsWith(prefix) ? Math.max(last, Number(code.slice(prefix.length)) || 0) : last;
  }, 0) + 1;
  const receipt = {
    id: crypto.randomUUID(), operationId: key, receiptCode: 'BM-' + key,
    shortCode: prefix + String(sequence).padStart(4, '0'),
    receivedAt, apartmentCode: apartment.code, apartmentId: apartment.id, month,
    amount: String(BigInt(input.amount)), payerName: input.payerName.trim(), method: input.method, note: input.note,
    collectorId: user.id, collector: user.displayName, operator: user.displayName,
    kind: row ? 'FEE' : 'CONTRIBUTION', chargeId: row?.id, campaignId: campaign?.id,
    content: row?.feeName ?? campaign.title,
  };
  ledger.receipts.push(receipt);
  ledger.operations[key] = { userId: user.id, identity: requestIdentity, receipt };
  save(state);
  return receipt;
}

function recover({ state, user, method, segments, headers }) {
  cashier(user);
  const [, , key, action] = segments;
  if (!uuid.test(key ?? '')) fail(404, 'Chưa tìm thấy mã thao tác.');
  const previous = state.ledger.operations[key];
  if (previous && previous.userId !== user.id) fail(404, 'Chưa tìm thấy mã thao tác.');
  if (previous?.receipt) return { ...previous.receipt, status: 'COMMITTED' };
  if (method === 'POST' && action === 'close' && headers?.['X-Payment-Account'] === user.accountId) {
    state.ledger.operations[key] = { userId: user.id };
    save(state);
    return { status: 'CLOSED' };
  }
  if (previous) return { status: 'CLOSED' };
  fail(404, 'Chưa tìm thấy mã thao tác.');
}

function chargeRequest(context) {
  const { state, user, segments, method, url } = context;
  const [, id, action] = segments;
  if (id === 'fee-options') return state.ledger.fees.map(({ id, name }) => ({ id, name }));
  if (!id) {
    const all = scopedCharges(state, user, url.searchParams);
    return { ...page(all, url.searchParams), summary: totals(all) };
  }
  const row = state.ledger.charges.find((charge) => charge.id === id);
  if (!row || !canVisit(user, state.housing.apartments.find((item) => item.id === row.apartmentId))) {
    fail(404, 'Không tìm thấy khoản phải thu.', undefined, 'CHARGE_NOT_FOUND');
  }
  if (action !== 'payments') return chargeView(row, state.ledger);
  if (method === 'POST') return commitPayment(context, row);
  return page(scopedReceipts(state, user).filter((receipt) => receipt.chargeId === id), url.searchParams);
}

function periodRequest({ state, user, method, segments, input, url }) {
  admin(user);
  const [, id, action, householdId] = segments;
  const { ledger, housing } = state;
  function rows(period) {
    return ledger.charges.filter((row) => row.periodId === period.id).map((row) => chargeView(row, ledger));
  }
  function details(period) {
    const charges = rows(period);
    const summary = totals(charges);
    const issues = housing.apartments.filter((row) => row.status === 'REVIEW').map((row) => ({
      id: row.id, apartmentCode: row.code, message: 'Căn cần rà soát tình trạng cư trú.', requiresConfirmation: true,
    }));
    return { ...period, total: summary.amount, paid: summary.paid, balance: summary.balance, collectionRate: summary.rate,
      chargeCount: charges.length, apartmentCount: new Set(charges.map((row) => row.apartmentId)).size, issueCount: issues.length,
      requiresConfirmation: issues.length > 0, warnings: issues.map((row) => row.apartmentCode + ': ' + row.message).join('\n'), issues };
  }
  if (!id && method === 'GET') return page(ledger.periods.filter((row) =>
    !url.searchParams.get('month') || row.month === url.searchParams.get('month')).toReversed().map(details), url.searchParams);
  if (!id && method === 'POST') {
    if (!monthPattern.test(input.month ?? '') || input.month < currentMonth()) fail(400, 'Chọn tháng hiện tại hoặc tương lai.');
    if (ledger.periods.some((row) => row.month === input.month)) fail(409, 'Đã có kỳ thu tháng này.');
    const period = { id: crypto.randomUUID(), month: input.month, status: 'DRAFT', revision: 1 };
    ledger.periods.push(period);
    ledger.charges.push(...makeCharges(period, housing, applicableFees(ledger, period.month)));
    save(state);
    return details(period);
  }
  const period = ledger.periods.find((row) => row.id === id);
  if (!period) fail(404, 'Không tìm thấy kỳ thu.');
  if (method === 'POST') {
    if (period.status !== 'DRAFT' || Number(input.revision) !== period.revision) fail(409, 'Kỳ thu đã đổi. Mở lại trước khi tiếp tục.');
    if (action === 'finalize') {
      const info = details(period);
      if (!info.chargeCount || (info.requiresConfirmation && !input.acceptWarnings)) fail(409, 'Rà soát khoản và xác nhận các cảnh báo trước khi chốt.');
      period.status = 'FINALIZED';
    } else if (action === 'regenerate') {
      const existing = new Set(rows(period).map((row) => row.id));
      ledger.charges.push(...makeCharges(period, housing, applicableFees(ledger, period.month)).filter((row) => !existing.has(row.id)));
    } else fail(404, 'Thao tác kỳ thu chưa được hỗ trợ.');
    period.revision += 1;
    save(state);
    return details(period);
  }
  if (action === 'issues') return page(details(period).issues, url.searchParams);
  const matched = rows(period).filter((row) => !url.searchParams.get('apartmentCode') ||
    row.apartmentCode.includes(url.searchParams.get('apartmentCode').toUpperCase()));
  if (action === 'charges') return page(matched, url.searchParams);
  if (action === 'notices') {
    const notices = [...new Set(matched.map((row) => row.householdId))].map((key) => {
      const items = matched.filter((row) => row.householdId === key);
      const summary = totals(items);
      return { id: key, items, period: period.month, preview: period.status === 'DRAFT', generatedAt: now(),
        apartmentCode: items[0].apartmentCode, householdLabel: items[0].householdLabel, headName: items[0].headName,
        total: summary.amount, paid: summary.paid, balance: summary.balance };
    });
    if (!householdId) return page(notices, url.searchParams);
    if (householdId === 'export') {
      if (period.status !== 'FINALIZED') fail(409, 'Chốt kỳ trước khi xuất thông báo.');
      return previewCsv([['Căn hộ', 'Hộ gia đình', 'Phải thu', 'Đã thu', 'Còn lại'],
        ...notices.map((row) => [row.apartmentCode, row.householdLabel, row.total, row.paid, row.balance])]);
    }
    const result = notices.find((row) => row.id === householdId);
    if (!result) fail(404, 'Không tìm thấy thông báo thu.');
    return result;
  }
  return details(period);
}

function applicableFees(ledger, month) {
  return ledger.fees.map((fee) => {
    const rates = fee.rates ?? [{ effectiveMonth: fee.effectiveMonth, unitPrice: fee.unitPrice }];
    const rate = rates.filter((row) => row.effectiveMonth <= month)
      .toSorted((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth))[0];
    return rate ? { ...fee, ...rate, id: fee.id } : { ...fee, active: false };
  });
}

function feeRequest({ state, user, method, segments, input, url }) {
  admin(user);
  const [, id, action] = segments;
  const { ledger } = state;
  const fees = ledger.fees;
  const fee = fees.find((row) => row.id === id);
  if (id && !fee) fail(404, 'Không tìm thấy loại phí.');
  if (action === 'rates') {
    fee.rates ??= [{ id: fee.id + '-first', effectiveMonth: fee.effectiveMonth, unitPrice: fee.unitPrice, reason: 'Giá ban đầu' }];
    if (method === 'POST') {
      if (!monthPattern.test(input.effectiveMonth ?? '') || !integer.test(input.unitPrice ?? '') || !input.reason?.trim()) fail(400, 'Kiểm tra đơn giá và tháng hiệu lực.');
      if (fee.rates.some((row) => row.effectiveMonth === input.effectiveMonth)) fail(409, 'Đã có giá tại tháng hiệu lực này.');
      fee.rates.push({ ...input, id: crypto.randomUUID() });
      save(state);
    }
    const current = applicableFees(ledger, currentMonth()).find((row) => row.id === fee.id);
    return page(fee.rates.toSorted((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth)).map((row) => ({ ...row,
      status: row.effectiveMonth > currentMonth() ? 'UPCOMING' : row.effectiveMonth === current.effectiveMonth ? 'CURRENT' : 'EXPIRED' })), url.searchParams);
  }
  if (method === 'GET') {
    if (fee) return applicableFees(ledger, currentMonth()).find((row) => row.id === id);
    const query = url.searchParams;
    return page(applicableFees(ledger, currentMonth()).filter((row) =>
      (!query.get('search') || [row.name, row.code].join(' ').toLocaleLowerCase('vi-VN').includes(query.get('search').toLocaleLowerCase('vi-VN'))) &&
      (!query.get('nature') || row.nature === query.get('nature')) &&
      (!query.get('active') || String(row.active) === query.get('active'))), query);
  }
  if (method === 'PATCH' && fee && input.name?.trim()) {
    Object.assign(fee, input);
    save(state);
    return fee;
  }
  if (method === 'POST' && input.name?.trim() && monthPattern.test(input.effectiveMonth ?? '') && integer.test(input.unitPrice ?? '')) {
    const created = { ...input, id: crypto.randomUUID(), code: 'BM-' + (fees.length + 1), active: true, nature: 'MANDATORY' };
    fees.push(created);
    save(state);
    return created;
  }
  fail(400, 'Kiểm tra thông tin danh mục phí.');
}

function campaignRequest(context) {
  const { state, user, method, segments, input, url } = context;
  const [resource, id, action] = segments;
  const { ledger } = state;
  if (resource === 'contribution-household') {
    cashier(user);
    const code = url.searchParams.get('apartmentCode')?.toUpperCase();
    const apartment = state.housing.apartments.find((row) => row.code === code);
    if (!canVisit(user, apartment) || !apartment.householdId) fail(404, 'Không tìm thấy hộ hiện hành trong phạm vi.');
    return { id: apartment.householdId, apartmentId: apartment.id, householdId: apartment.householdId, apartmentCode: apartment.code,
      householdLabel: state.housing.households.find((row) => row.id === apartment.householdId)?.label,
      headName: state.housing.residents.find((row) => row.householdId === apartment.householdId && row.role === 'HEAD')?.fullName };
  }
  const campaignId = resource === 'payments' ? String(input.campaignId) : id;
  const campaign = ledger.campaigns.find((row) => row.id === campaignId);
  if (campaignId && !campaign) fail(404, 'Không tìm thấy quỹ.', undefined, 'CAMPAIGN_NOT_FOUND');
  if (resource === 'payments' && method === 'POST') return commitPayment(context, undefined, campaign);
  const receipts = scopedReceipts(state, user);
  function campaignView(row) {
    const matching = receipts.filter((receipt) => receipt.campaignId === row.id && !receipt.reversed);
    const received = matching.reduce((sum, receipt) => sum + BigInt(receipt.amount), 0n);
    const target = BigInt(row.target);
    return { ...row, received: String(received), remaining: String(received < target ? target - received : 0n),
      percent: target > 0n ? String(received * 100n / target) : '0', transactions: matching.length, collectible: row.status === 'OPEN' };
  }
  if (method === 'GET') return action === 'payments' ? page(receipts.filter((row) => row.campaignId === id), url.searchParams)
    : campaign ? campaignView(campaign) : page(ledger.campaigns.map(campaignView), url.searchParams);
  admin(user);
  if (method === 'POST' && action === 'close') {
    Object.assign(campaign, { status: 'CLOSED', closedAt: now() });
    save(state);
    return null;
  }
  if (method === 'POST' && !id && input.title?.trim() && integer.test(input.target ?? '') && BigInt(input.target) > 0n) {
    const created = { ...input, id: crypto.randomUUID(), status: 'OPEN', createdAt: now() };
    ledger.campaigns.push(created);
    save(state);
    return campaignView(created);
  }
  fail(400, 'Kiểm tra thông tin quỹ.');
}

export function billingRequest(context) {
  const [resource, subresource] = context.segments;
  if (resource === 'charges') return chargeRequest(context);
  if (resource === 'billing-periods') return periodRequest(context);
  if (resource === 'fee-types') return feeRequest(context);
  if (resource === 'payments' && subresource === 'operations') return recover(context);
  return campaignRequest(context);
}
