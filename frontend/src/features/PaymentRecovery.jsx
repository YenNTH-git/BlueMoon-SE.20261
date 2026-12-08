import { createContext, useContext, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { api, sessionAction } from '../api/client';
import { StatusBadge } from '../components/Surface';

const Recovery = createContext(null);
const changed = 'bluemoon-payment-operation';
const recoverySuffix = 'bluemoon.pending-payment.';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const confirmedRejections = new Set([
  'AMOUNT_EXCEEDS_BALANCE', 'CAMPAIGN_NOT_OPEN', 'CAMPAIGN_METADATA_MISSING', 'CHARGE_NOT_FOUND',
  'APARTMENT_NOT_FOUND', 'CAMPAIGN_NOT_FOUND', 'VALIDATION_ERROR', 'INVALID_JSON',
]);

function subscribe(callback) {
  window.addEventListener('storage', callback);
  window.addEventListener(changed, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(changed, callback);
  };
}

function read(slot) {
  try {
    const value = slot && window.localStorage.getItem(slot);
    return uuidPattern.test(value ?? '') ? value : null;
  } catch {
    return null;
  }
}

function update(slot, value) {
  if (value) window.localStorage.setItem(slot, value);
  else window.localStorage.removeItem(slot);
  window.dispatchEvent(new Event(changed));
}

function withSlot(slot, action) {
  if (!navigator.locks) throw new Error('Trình duyệt chưa hỗ trợ khóa thao tác thu. Dùng Edge hoặc Chrome qua localhost hoặc HTTPS.');
  return navigator.locks.request(slot, action);
}

export function usePaymentRecovery() {
  return useContext(Recovery);
}

export function PaymentRecoveryProvider({ accountId, onSessionExpired, children }) {
  const slot = accountId ? recoverySuffix + accountId : null;
  const pending = useSyncExternalStore(subscribe, () => read(slot));
  const [processing, setProcessing] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const [resolvedKey, setResolvedKey] = useState(null);
  const active = useRef(false);

  function begin() {
    if (active.current) return false;
    active.current = true;
    setProcessing(true);
    setOutcome(null);
    return true;
  }

  function end() {
    active.current = false;
    setProcessing(false);
  }

  async function sessionWasLost(problem) {
    if (problem.status === 401) {
      onSessionExpired(accountId);
      return true;
    }
    if (problem.status === 403) {
      try {
        const session = await api('/me', { signal: AbortSignal.timeout(10000) });
        if (session.accountId !== accountId || !session.authorities.includes('ROLE_CASHIER')) {
          onSessionExpired(accountId);
          return true;
        }
      } catch (sessionError) {
        if (sessionError.status === 401) {
          onSessionExpired(accountId);
          return true;
        }
      }
    }
    return false;
  }

  async function resolve(key, result) {
    if (result?.status !== 'CLOSED' && (result?.status !== 'COMMITTED' || !result.id || !result.receiptCode)) {
      throw new Error('Máy chủ chưa xác nhận kết quả thao tác.');
    }
    await withSlot(slot, () => {
      if (read(slot) === key) update(slot, null);
    });
    setResolvedKey(key);
    return result;
  }

  async function send(endpoint, key, input, retry) {
    if (!slot || !begin()) return null;
    try {
      await withSlot(slot, () => {
        const existing = read(slot);
        if (retry ? existing !== key : existing != null) {
          throw new Error('Kiểm tra mã thao tác đang chờ trước khi ghi thu mới.');
        }
        if (!retry) update(slot, key);
      });
      try {
        const saved = await sessionAction(endpoint, input, 'POST', { 'Idempotency-Key': key, 'X-Payment-Account': accountId },
          { signal: AbortSignal.timeout(15000) });
        if (saved?.operationId !== key) throw new Error('Phản hồi chưa xác nhận đúng mã thao tác.');
        const result = await resolve(key, { ...saved, status: 'COMMITTED' });
        setOutcome({ ...result, key });
        return result;
      } catch (problem) {
        if (await sessionWasLost(problem)) return null;
        if (confirmedRejections.has(problem.code) && problem.status >= 400 && problem.status < 500) {
          try {
            const result = await closeOnServer(key);
            if (result.status === 'COMMITTED') {
              setOutcome({ ...result, key });
              return result;
            }
            setOutcome({ key, status: 'FAILED', message: problem.message });
            return null;
          } catch (closeError) {
            if (await sessionWasLost(closeError)) return null;
          }
        }
        setOutcome({ key, status: 'UNKNOWN', message: 'Chưa xác định máy chủ đã ghi tiền hay chưa. Hãy kiểm tra mã thao tác.' });
        return null;
      }
    } finally {
      end();
    }
  }

  async function closeOnServer(key) {
    return resolve(key, await sessionAction('/payments/operations/' + key + '/close', undefined, 'POST',
      { 'X-Payment-Account': accountId }, { signal: AbortSignal.timeout(15000) }));
  }

  async function check(close = false) {
    const key = read(slot);
    if (!key || !begin()) return;
    try {
      const result = close ? await closeOnServer(key) : await resolve(key,
        await api('/payments/operations/' + key, { signal: AbortSignal.timeout(10000) }));
      setOutcome({ ...result, key });
    } catch (problem) {
      if (await sessionWasLost(problem)) return;
      setOutcome({ key, status: 'UNKNOWN', message: problem.status === 404
        ? 'Chưa tìm thấy kết quả. Yêu cầu ban đầu vẫn có thể đang chạy. Hãy kiểm tra lại hoặc kết thúc mã chưa ghi tiền.'
        : 'Chưa xác định kết quả. ' + problem.message });
    } finally {
      end();
    }
  }

  return <Recovery.Provider value={{ pending, processing, outcome, resolvedKey, send, check, dismiss: () => setOutcome(null) }}>
    {children}
  </Recovery.Provider>;
}

export function PendingPaymentPanel() {
  const recovery = usePaymentRecovery();
  if (!recovery?.pending && !recovery?.outcome) return null;
  const { pending, processing, outcome: latest, check, dismiss } = recovery;
  const outcome = !pending || latest?.key === pending ? latest : null;
  const statusText = {
    UNKNOWN: outcome?.message,
    FAILED: 'Không ghi nhận giao dịch. ' + outcome?.message,
    CLOSED: 'Máy chủ xác nhận mã đã kết thúc và chưa ghi tiền. Có thể bắt đầu thao tác mới.',
    COMMITTED: (outcome?.reversed ? 'Đã tìm thấy phiếu lưu của giao dịch lịch sử đã đảo. ' : 'Máy chủ đã ghi nhận giao dịch. ') + (outcome?.shortCode || outcome?.receiptCode),
  };
  return <section className="panel management recovery-panel" aria-label="Phục hồi giao dịch">
    <div className="management-head">
      <h2>Phục hồi giao dịch</h2>
      {pending && <StatusBadge tone="warning">Cần đối soát</StatusBadge>}
    </div>
    {pending && <p className="operation-key">Mã thao tác <code>{pending}</code></p>}
    <p role="status">{processing ? 'Đang xử lý…' : outcome ? statusText[outcome.status]
      : 'Chưa xác định kết quả. Kiểm tra mã trước khi ghi thu mới.'}</p>
    <div className="management-actions">
      {pending && <>
        <button className="primary" disabled={processing} onClick={() => check()}>Kiểm tra giao dịch</button>
        <button className="outline" disabled={processing} onClick={() => {
          if (window.confirm('Kết thúc mã chưa ghi tiền? Nếu đã ghi thành công, hệ thống sẽ trả lại phiếu gốc.')) check(true);
        }}>Kết thúc mã chưa ghi tiền</button>
      </>}
      {outcome?.status === 'COMMITTED' && <Link className="outline" to={'/giao-dich?receipt=' + outcome.id}>Xem phiếu thu</Link>}
      {!pending && !processing && <button className="outline" onClick={dismiss}>Đóng kết quả phục hồi</button>}
    </div>
  </section>;
}
