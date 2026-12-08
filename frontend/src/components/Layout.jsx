import { PendingPaymentPanel } from '../features/PaymentRecovery';
import { useEffect, useRef, useState } from 'react';
import { Building2, LogIn, LogOut, Menu, Moon, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { groups, modules, overview } from '../modules';

function NavigationLink({ item, close }) {
  return <NavLink to={item.path} end onClick={close}><item.icon size={18} aria-hidden="true" />{item.label}</NavLink>;
}

function SidebarContent({ session, close }) {
  return <>
      <NavLink className="brand" to="/" onClick={close}>
        <span className="brand-mark"><Moon size={20} aria-hidden="true" /></span>
        <span><strong>BlueMoon</strong><small>Quản lý chung cư</small></span>
      </NavLink>
      {session && <nav aria-label="Điều hướng chính">
        <NavigationLink item={overview} close={close} />
        {groups.map(({ title, modules }) => <div className="nav-group" key={title}>
          <p>{title}</p>
          {modules.filter((item) => !item.adminOnly || session.authorities.includes('ROLE_ADMIN'))
            .map((item) => <NavigationLink key={item.path} item={item} close={close} />)}
        </div>)}
      </nav>}
      <div className="sidebar-foot"><Building2 size={17} aria-hidden="true" /> Ban quản trị BlueMoon</div>
  </>;
}

export default function Layout({ session, onLogout }) {
  const [open, setOpen] = useState(false);
  const drawer = useRef(null);
  const menu = useRef(null);
  const content = useRef(null);
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const title = [...modules, overview].find((item) => item.path === pathname)?.label
    || (pathname === '/dang-nhap' ? 'Đăng nhập' : 'Trang không tồn tại');
  const role = session?.authorities.includes('ROLE_ADMIN') ? 'Ban quản trị' : 'Thủ quỹ';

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

  return <div className={pathname === '/dang-nhap' && !session ? 'shell shell-login' : 'shell'}>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <aside className="sidebar"><SidebarContent session={session} /></aside>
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
      <SidebarContent session={session} close={() => drawer.current.close()} />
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
      <main ref={content} id="main-content" tabIndex={-1}><PendingPaymentPanel /><Outlet /></main>
    </div>
  </div>;
}
