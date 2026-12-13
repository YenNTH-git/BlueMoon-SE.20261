import { PendingPaymentPanel } from '../features/PaymentRecovery';
import { useEffect, useRef, useState } from 'react';
import { Building2, LogIn, LogOut, Menu, Moon, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { adminPortalModules, modules, navigationGroups, overview, residentGroups } from '../modules';

function NavigationLink({ item, close, isAdmin }) {
  const { pathname } = useLocation();
  const accountSection = item.path === '/ho-so' && pathname === '/doi-mat-khau';
  const label = (!isAdmin && item.cashierNavLabel) || item.navLabel || item.label;
  const content = <><item.icon size={18} aria-hidden="true" />{label}</>;
  if (accountSection) return <Link to={item.path} onClick={close} className="active" aria-current="location">{content}</Link>;
  return <NavLink to={item.path} end={item.path !== '/can-ho'} onClick={close}>{content}</NavLink>;
}

function SidebarContent({ session, close, preview }) {
  const isAdmin = session?.authorities.includes('ROLE_ADMIN');
  const isResident = session?.authorities.includes('ROLE_USER');
  const groups = isResident ? residentGroups : navigationGroups(isAdmin);
  return <>
      <NavLink className="brand" to="/" onClick={close}>
        <span className="brand-mark"><Moon size={20} aria-hidden="true" /></span>
        <span><strong>BlueMoon</strong><small>Quản lý chung cư</small></span>
      </NavLink>
      {session && <nav aria-label="Điều hướng chính">
        {!isResident && <NavigationLink item={overview} close={close} />}
        {groups.map(({ title, modules }) => <div className="nav-group" key={title}>
          <p>{title}</p>
          {modules.map((item) => <NavigationLink key={item.path} item={item} isAdmin={isAdmin} close={close} />)}
          {title === 'HỆ THỐNG' && isAdmin && !preview && adminPortalModules.map((item) =>
            <NavigationLink key={item.path} item={item} isAdmin close={close} />)}
        </div>)}
      </nav>}
      <div className="sidebar-foot"><Building2 size={17} aria-hidden="true" /> Ban quản trị BlueMoon</div>
  </>;
}

export default function Layout({ session, onLogout, preview, Scope }) {
  const [open, setOpen] = useState(false);
  const [scopeRevision, setScopeRevision] = useState(0);
  const drawer = useRef(null);
  const menu = useRef(null);
  const content = useRef(null);
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const isResident = session?.authorities.includes('ROLE_USER');
  const pageModules = isResident ? [...residentGroups.flatMap((group) => group.modules), ...modules]
    : [...modules, ...adminPortalModules, overview];
  const title = pageModules.find((item) => item.path === pathname)?.label
    || (preview && pathname.startsWith('/can-ho/') ? 'Hồ sơ căn hộ' :
      pathname === '/dang-nhap' ? 'Đăng nhập' :
      pathname === '/dang-ky-thu-quy' ? 'Đăng ký thủ quỹ' : 'Trang không tồn tại');
  const role = isResident ? 'Chủ hộ' : session?.authorities.includes('ROLE_ADMIN') ? 'Ban quản trị' : 'Thủ quỹ';

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1024px)');
    function closeOnDesktop(event) {
      if (event.matches) drawer.current?.close();
    }
    breakpoint.addEventListener('change', closeOnDesktop);
    return () => breakpoint.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    drawer.current?.close();
    content.current?.focus();
  }, [pathname]);

  function showDrawer() {
    drawer.current.showModal();
    setOpen(true);
  }

  const guestRegistration = pathname === '/dang-ky-thu-quy' || (preview && pathname === '/trang-thai-dang-ky');
  return <div className={(pathname === '/dang-nhap' && !session) || guestRegistration ? 'shell shell-login' : 'shell'}>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <aside className="sidebar"><SidebarContent session={session} preview={preview} /></aside>
    <dialog ref={drawer} id="sidebar" className="navigation-drawer" aria-label="Điều hướng BlueMoon"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) drawer.current.close();
      }}
      onClose={() => {
        setOpen(false);
        if (document.activeElement === document.body) menu.current?.focus();
      }}>
      <button type="button" className="drawer-close outline" aria-label="Đóng menu" autoFocus
        onClick={() => drawer.current.close()}><X size={20} aria-hidden="true" /></button>
      <SidebarContent session={session} preview={preview} close={() => drawer.current.close()} />
    </dialog>
    <div className="workspace">
      <header className="workspace-header">
        <div className="header-title">
          <button ref={menu} className="menu" type="button" aria-label="Mở menu" aria-expanded={open}
            aria-haspopup="dialog" aria-controls="sidebar" onClick={showDrawer}><Menu size={21} aria-hidden="true" /></button>
          <span className="breadcrumb">BlueMoon</span>
          <span className="breadcrumb" aria-hidden="true">/</span><strong>{title}</strong>
        </div>
        {session ? <div className="account-header-actions">
          <Link className="account-header-name" to="/ho-so">
            <span className="account-header-avatar" aria-hidden="true">{session.displayName?.trim().charAt(0).toLocaleUpperCase('vi-VN')}</span>
            <span><strong>{session.displayName}</strong><small>{role}</small></span>
          </Link>
          <button className="outline" onClick={onLogout}><LogOut size={17} aria-hidden="true" /> Đăng xuất</button>
        </div> : pathname !== '/dang-nhap' && <Link className="outline" to="/dang-nhap"><LogIn size={17} aria-hidden="true" /> Đăng nhập</Link>}
      </header>
      <main ref={content} id="main-content" tabIndex={-1}>
        {preview && <p className="smart-preview-notice no-print">Smart UI Preview · Dữ liệu mô phỏng trên trình duyệt</p>}
        {Scope && session && !guestRegistration && <Scope key={session.accountId} session={session}
          changed={() => setScopeRevision((value) => value + 1)} />}
        <PendingPaymentPanel /><Outlet key={scopeRevision} />
      </main>
    </div>
  </div>;
}
