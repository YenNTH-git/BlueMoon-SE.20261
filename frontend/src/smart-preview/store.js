import { initialHousing, initialLedger } from './data';

const storageKey = 'bluemoon.smart-preview.v1';
const sessionKey = storageKey + '.session';
const scopeKey = storageKey + '.scope';
export const towers = [{ id: 'A', name: 'Tòa A' }, { id: 'B', name: 'Tòa B' }];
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
      account('cashier-ab', 'smart-thuquy-ab', 'Thủ quỹ hai tòa', 'CASHIER', ['A', 'B']),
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
    save(state);
  }
  return state;
}

export function activeAccount(state) {
  return state.accounts.find((row) => row.id === sessionStorage.getItem(sessionKey) && row.status === 'ACTIVE');
}

export function setAccount(id) {
  if (id) sessionStorage.setItem(sessionKey, id);
  else sessionStorage.removeItem(sessionKey);
  sessionStorage.removeItem(scopeKey);
}

export function getScope(user) {
  const wanted = sessionStorage.getItem(scopeKey) ?? '';
  return (user.role === 'ADMIN' ? towers.some(({ id }) => id === wanted) : user.towerIds.includes(wanted)) ? wanted : '';
}

export function setScope(tower) {
  if (tower) sessionStorage.setItem(scopeKey, tower);
  else sessionStorage.removeItem(scopeKey);
}

export function profile({ password: secret, ...account }) {
  return account;
}

export function fail(status, message, fieldErrors, code) {
  throw Object.assign(new Error(message), { status, fieldErrors, code });
}
