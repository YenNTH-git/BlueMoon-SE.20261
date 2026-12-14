import { initialHousing, initialLedger } from './data';

const storageKey = 'bluemoon.smart-preview.v1';
const sessionKey = storageKey + '.session';
export const towers = [{ id: 'A', name: 'Tòa A' }];
export const now = () => new Date().toISOString();
export const password = () => 'BM-' + crypto.randomUUID().slice(0, 8);
const account = (id, login, displayName, role, towerIds) => ({
  id, accountId: id, login, displayName, role, towerIds, status: 'ACTIVE',
  authorities: ['ROLE_' + role], password: password(), createdAt: now(),
});

function initialState() {
  return {
    accounts: [
      account('admin', 'smart-admin', 'Ban quản trị mẫu', 'ADMIN', []),
      account('cashier-a', 'smart-thuquy-a', 'Thủ quỹ tòa A', 'CASHIER', ['A']),
      account('cashier-ab', 'smart-thuquy-ab', 'Thủ quỹ tòa A (2)', 'CASHIER', ['A']),
    ],
    requests: [],
  };
}

export function save(state) {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

export function read() {
  const saved = localStorage.getItem(storageKey);
  const state = saved ? JSON.parse(saved) : initialState();
  if (!state.housing || !state.ledger) {
    state.housing ??= initialHousing();
    state.ledger ??= initialLedger(state.housing);
  }
  if (!state.singleBuilding) {
    migrateHousingToA(state);
    state.singleBuilding = true;
    save(state);
  }
  return state;
}

function migrateHousingToA(state) {
  const { apartments, households, residents } = state.housing;
  const used = new Set(apartments.filter((row) => row.code === 'A-' + row.floor + row.code.slice(-2)
    && row.code.slice(-2) !== '00').map((row) => row.code));
  const renamed = new Map();
  for (const row of apartments) {
    if (!used.has(row.code)) {
      const available = Array.from({ length: 99 }, (_, index) => 'A-' + row.floor + String(index + 1).padStart(2, '0'));
      const preferred = 'A-' + row.floor + row.code.slice(-2);
      const next = available.includes(preferred) && !used.has(preferred)
        ? preferred : available.find((code) => !used.has(code));
      if (!next) continue;
      renamed.set(row.code, next);
      row.code = next;
      used.add(next);
    }
    row.tower = 'A';
  }
  for (const row of [...households, ...residents, ...state.ledger.charges]) {
    const oldCode = row.apartmentCode;
    row.apartmentCode = renamed.get(oldCode) ?? oldCode;
    if (row.label === 'Hộ mẫu ' + oldCode) row.label = 'Hộ mẫu ' + row.apartmentCode;
    if ('tower' in row) row.tower = 'A';
  }
  for (const receipt of state.ledger.receipts) {
    const currentCode = renamed.get(receipt.apartmentCode);
    if (currentCode) receipt.currentApartmentCode = currentCode;
  }
  for (const row of state.accounts.filter((item) => item.role === 'CASHIER' && item.towerIds?.length)) {
    row.towerIds = ['A'];
    if (row.displayName === 'Thủ quỹ hai tòa') row.displayName = 'Thủ quỹ tòa A (2)';
  }
  for (const row of state.requests) {
    row.towerId = 'A';
    if (row.towerIds?.length) row.towerIds = ['A'];
  }
}

export function activeAccount(state) {
  return state.accounts.find((row) => row.id === sessionStorage.getItem(sessionKey) && row.status === 'ACTIVE');
}

export function setAccount(id) {
  if (id) sessionStorage.setItem(sessionKey, id);
  else sessionStorage.removeItem(sessionKey);
}

export function profile({ password: secret, ...account }) {
  return account;
}

export function fail(status, message, fieldErrors, code) {
  throw Object.assign(new Error(message), { status, fieldErrors, code });
}
