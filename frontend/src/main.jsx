import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './features/Login';
import CashierRegistration from './features/CashierRegistration';
import Accounts from './features/Accounts';
import AccountProfile from './features/AccountProfile';
import AccountPassword from './features/AccountPassword';
import Campaigns from './features/Campaigns';
import Apartments from './features/Apartments';
import Households from './features/Households';
import HouseholdVehicles from './features/HouseholdVehicles';
import FeeTypes from './features/FeeTypes';
import BillingPeriods from './features/BillingPeriods';
import MandatoryCollections from './features/MandatoryCollections';
import Overview from './features/Overview';
import Transactions from './features/Transactions';
import Reports from './features/Reports';
import {
  ResidentAccounts, ResidentCampaigns, ResidentCharges, ResidentFeedback, ResidentHome,
  ResidentMembers, ResidentReview, ResidentTransactions,
} from './features/ResidentPortal';
import { PaymentRecoveryProvider } from './features/PaymentRecovery';
import { api, sessionAction } from './api/client';
import './styles.css';
import './print.css';

function App({ preview }) {
  const [session, setSession] = useState(undefined);
  const [notice, setNotice] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api('/me', { signal: controller.signal }).then(setSession).catch(() => { if (!controller.signal.aborted) setSession(null); });
    return () => controller.abort();
  }, []);

  const isAdmin = session?.authorities.includes('ROLE_ADMIN');
  const isResident = session?.authorities.includes('ROLE_USER');

  function protectedPage(element, adminOnly = false, residentOnly = false) {
    if (session === undefined) return <p role="status">Đang kiểm tra phiên…</p>;
    if (!session) return <Navigate to="/dang-nhap" replace />;
    if ((adminOnly && !isAdmin) || (residentOnly && !isResident)) {
      return <p role="alert" className="notice">Bạn không có quyền truy cập phân hệ này.</p>;
    }
    return element;
  }

  function passwordChanged() {
    setSession(null);
    setNotice({ message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.' });
  }

  async function logout() {
    try {
      await sessionAction('/auth/logout');
      setSession(null);
      setNotice({ message: 'Đã đăng xuất.' });
    } catch (error) {
      setNotice({ message: error.message, error: true });
    }
  }

  function paymentSessionExpired(accountId) {
    setSession((current) => current?.accountId === accountId ? null : current);
    setNotice({ message: 'Phiên ghi thu đã hết hạn. Đăng nhập lại để kiểm tra mã thao tác đang chờ.' });
  }

  const cashierId = session?.authorities.includes('ROLE_CASHIER') ? session.accountId : null;
  return <PaymentRecoveryProvider key={cashierId ?? 'no-cashier'} accountId={cashierId} onSessionExpired={paymentSessionExpired}>
    {notice && <div className={notice.error ? 'toast notice' : 'toast'} role={notice.error ? 'alert' : 'status'}>
      {notice.message}<button onClick={() => setNotice(null)} aria-label="Đóng thông báo">×</button>
    </div>}
    <Routes>
      <Route element={<Layout session={session} onLogout={logout} preview={Boolean(preview)} Scope={preview?.TowerScope} />}>
        <Route index element={protectedPage(isResident ? <Navigate to="/can-ho" replace />
          : <Overview isAdmin={isAdmin} preview={Boolean(preview)} />)} />
        <Route path="/dang-nhap" element={<Login session={session} onLogin={setSession}
          extra={preview ? <preview.LoginLinks /> : <div className="smart-login-links">
            <Link to="/dang-ky-thu-quy">Đăng ký thủ quỹ</Link>
          </div>} />} />
        <Route path="/dang-ky-thu-quy" element={preview ? <preview.Registration />
          : session ? <Navigate to="/" replace /> : <CashierRegistration />} />
        {preview && <Route path="/trang-thai-dang-ky" element={<preview.RegistrationStatus />} />}
        <Route path="/dong-gop" element={protectedPage(isResident ? <ResidentCampaigns /> : <Campaigns isAdmin={isAdmin} />)} />
        <Route path="/ho-so" element={protectedPage(<AccountProfile readOnly={isResident} onProfileUpdated={(profile) =>
          setSession((current) => current?.accountId === profile.accountId ? profile : current)} />)} />
        <Route path="/doi-mat-khau" element={protectedPage(<AccountPassword onPasswordChanged={passwordChanged} />)} />
        <Route path="/tai-khoan" element={protectedPage(isAdmin ?
          (preview ? <preview.CashierManagement /> : <Accounts />) : <Navigate to="/ho-so" replace />)} />
        <Route path="/can-ho" element={protectedPage(isResident ? <ResidentHome />
          : <Apartments isAdmin={isAdmin} previewSession={preview ? session : undefined} />)} />
        {preview && <Route path="/can-ho/:id" element={protectedPage(<preview.ApartmentProfile isAdmin={isAdmin} />)} />}
        <Route path="/nhan-khau" element={protectedPage(<Households preview={Boolean(preview)} />, true)} />
        <Route path="/dang-ky-xe" element={protectedPage(<HouseholdVehicles />, true)} />
        <Route path="/danh-muc-phi" element={protectedPage(<FeeTypes />, true)} />
        <Route path="/ky-thu" element={protectedPage(<BillingPeriods preview={Boolean(preview)} />, true)} />
        <Route path="/khoan-phai-thu" element={protectedPage(isResident ? <Navigate to="/khoan-phai-dong" replace />
          : <MandatoryCollections isAdmin={isAdmin} preview={Boolean(preview)} />)} />
        <Route path="/giao-dich" element={protectedPage(isResident ? <ResidentTransactions />
          : <Transactions isAdmin={isAdmin} preview={Boolean(preview)} />)} />
        <Route path="/ho-gia-dinh" element={protectedPage(<ResidentMembers />, false, true)} />
        <Route path="/khoan-phai-dong" element={protectedPage(<ResidentCharges />, false, true)} />
        <Route path="/phan-anh" element={protectedPage(<ResidentFeedback />, false, true)} />
        <Route path="/quan-ly-phan-anh" element={protectedPage(<ResidentReview />, true)} />
        <Route path="/tai-khoan-chu-ho" element={protectedPage(<ResidentAccounts />, true)} />
        <Route path="/bao-cao" element={protectedPage(<Reports preview={Boolean(preview)} />, true)} />
        <Route path="*" element={<section className="panel placeholder"><h1>Không tìm thấy trang</h1><Link to="/">Về tổng quan</Link></section>} />
      </Route>
    </Routes>
  </PaymentRecoveryProvider>;
}

function mount(preview) {
  createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App preview={preview} /></BrowserRouter></StrictMode>);
}

if (import.meta.env.DEV && import.meta.env.MODE === 'smart-preview') {
  import('./smart-preview').then((preview) => mount(preview));
} else {
  mount();
}
