import { chargeView, page, totals } from './data';
import { fail, save } from './store';
import { previewCsv } from './csv';

export function canVisit(user, apartment) {
  return apartment && (user.role === 'ADMIN' || user.towerIds.includes(apartment.tower));
}

export function apartmentFor(state, user, id) {
  const apartment = state.housing.apartments.find((row) => row.id === id);
  if (!canVisit(user, apartment)) fail(404, 'Không tìm thấy căn hộ trong phạm vi được phép.');
  return apartment;
}

function view(state, apartment, user) {
  const { housing, ledger } = state;
  const residents = apartment.householdId ? housing.residents.filter((row) => row.householdId === apartment.householdId) : [];
  const household = housing.households.find((row) => row.id === apartment.householdId);
  const headName = residents.find((row) => row.role === 'HEAD')?.fullName;
  const charges = ledger.charges.filter((row) => row.apartmentId === apartment.id).map((row) => chargeView(row, ledger));
  const receipts = ledger.receipts.filter((row) => row.apartmentId === apartment.id).toReversed();
  const summary = totals(charges);
  return { ...apartment, householdLabel: household?.label, headName, residentCount: residents.length, balance: summary.balance,
    residents: user.role === 'ADMIN' ? residents : [], household, charges, receipts, summary,
    events: user.role === 'ADMIN' ? residents.filter((row) => row.arrivedOn).map((row) =>
      ({ id: row.id, fullName: row.fullName, date: row.arrivedOn, type: 'Chuyển đến' })) : [] };
}

export function housingRequest({ state, user, method, segments, input, url }) {
  const [resource, id, action] = segments;
  const params = url.searchParams;
  const { housing } = state;
  if (resource === 'apartments') {
    if (method === 'GET' && id === 'options') return housing.apartments.filter((row) => canVisit(user, row)).map((row) => row.code);
    if (method === 'GET' && id) return view(state, apartmentFor(state, user, id), user);
    if (method === 'GET') {
      const search = (params.get('search') ?? '').trim().toLocaleLowerCase('vi-VN');
      return page(housing.apartments.filter((row) => canVisit(user, row)).map((row) => view(state, row, user)).filter((row) => {
        const haystack = [row.code, row.tower, row.headName, ...row.residents.map((member) => member.fullName)].join(' ').toLocaleLowerCase('vi-VN');
        return haystack.includes(search) && (!params.get('tower') || row.tower === params.get('tower')) &&
          (!params.get('floor') || row.floor === Number(params.get('floor'))) &&
          (!params.get('status') || row.status === params.get('status')) &&
          (!params.get('residencyStatus') || (user.role === 'ADMIN' && row.residents.some((member) =>
            member.currentStatus === params.get('residencyStatus')))) &&
          (!params.get('debt') || (BigInt(row.balance) > 0n) === (params.get('debt') === 'due'));
      }), params);
    }
    if (user.role !== 'ADMIN') fail(403, 'Thao tác cần quyền Ban quản trị.');
    if (method === 'PATCH') {
      const apartment = apartmentFor(state, user, id);
      if (!['OCCUPIED', 'VACANT', 'REVIEW'].includes(input.status)) fail(400, 'Trạng thái căn không hợp lệ.');
      if (apartment.householdId && input.status === 'VACANT') fail(409, 'Căn vẫn có hộ cư trú.');
      apartment.status = input.status;
      save(state);
      return view(state, apartment, user);
    }
    if (method === 'POST') {
      const code = input.code?.trim().toUpperCase();
      const match = /^A-([1-9][0-9]?)(\d{2})$/.exec(code);
      const floor = Number(match?.[1]);
      if (!match || floor > 30 || match[2] === '00' || Number(input.areaM2) < 20) {
        fail(400, 'Nhập mã căn thuộc tầng 1–30 của tòa A và diện tích hợp lệ.');
      }
      if (housing.apartments.some((row) => row.code === code)) fail(409, 'Mã căn đã tồn tại.');
      const apartment = { id: crypto.randomUUID(), code, tower: 'A', floor, areaM2: input.areaM2, status: 'VACANT' };
      housing.apartments.push(apartment);
      save(state);
      return view(state, apartment, user);
    }
  }
  if (user.role !== 'ADMIN') fail(403, 'Chức năng cư trú yêu cầu quyền Ban quản trị.');
  if (resource === 'residents' || resource === 'households') {
    const rows = housing[resource];
    const record = rows.find((row) => row.id === id);
    if (method === 'PATCH' && resource === 'households' && record) {
      const members = housing.residents.filter((row) => row.householdId === id);
      if (action === 'head') {
        if (!members.some((row) => row.id === String(input.residentId))) fail(400, 'Chọn thành viên trong hộ.');
        members.forEach((row) => {
          row.role = row.id === String(input.residentId) ? 'HEAD' : 'MEMBER';
          row.relationship = row.role === 'HEAD' ? 'Chủ hộ' : null;
        });
        record.relationshipReview = true;
      } else if (input.label?.trim()) record.label = input.label.trim();
      save(state);
    } else if (method !== 'GET') fail(405, 'Tác vụ cư trú này chỉ khả dụng qua API thật.');
    if (id && id !== 'export' && !record) fail(404, 'Không tìm thấy hồ sơ cư trú.');
    if (action === 'residency-events') return { ...page(record.arrivedOn ?
      [{ id: record.id, type: 'ARRIVAL', startOn: record.arrivedOn }] : [], params), currentStatus: record.currentStatus };
    const enrich = (row) => resource === 'households'
      ? { ...row, headName: housing.residents.find((member) => member.householdId === row.id && member.role === 'HEAD')?.fullName,
        balance: totals(state.ledger.charges.filter((charge) => charge.householdId === row.id)
          .map((charge) => chargeView(charge, state.ledger))).balance }
      : { ...row, householdLabel: housing.households.find((household) => household.id === row.householdId)?.label };
    if (record) return enrich(record);
    const search = (params.get('search') ?? '').trim().toLocaleLowerCase('vi-VN');
    const matching = rows.filter((row) => [row.apartmentCode, row.code, row.label, row.fullName, row.phone]
      .join(' ').toLocaleLowerCase('vi-VN').includes(search) &&
      ['apartmentCode', 'householdId', 'currentStatus', 'role', 'residencyType', 'verificationStatus'].every((name) =>
        !params.get(name) || row[name] === params.get(name)) &&
      (!params.get('active') || String(!row.endedOn) === params.get('active')) &&
      (resource !== 'residents' || params.get('scope') !== 'HISTORY')).map(enrich);
    if (id === 'export' && resource === 'residents') {
      if (!params.get('apartmentCode') && !params.get('currentStatus')) fail(400, 'Chọn căn hoặc tình trạng cư trú.');
      return previewCsv([['Mã nhân khẩu', 'Họ tên', 'Mã căn', 'Tình trạng'],
        ...matching.map((row) => [row.code, row.fullName, row.apartmentCode, row.currentStatus])]);
    }
    return page(matching, params);
  }
  fail(404, 'Chưa có dữ liệu cư trú.');
}
