import { PendingPaymentPanel } from '../features/PaymentRecovery';
import { useEffect, useState } from 'react';
import { Building2, LogIn, LogOut, Menu, Moon, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { groups, modules, overview } from '../modules';

function NavigationLink({ item, close }) {
  return <NavLink to={item.path} end onClick={close}><item.icon size={19} />{item.label}</NavLink>;
}

export default function Layout({ session, onLogout }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const title = [...modules, overview].find((item) => item.path === pathname)?.label
    || (pathname === '/dang-nhap' ? 'Đăng nhập' : 'Trang không tồn tại');

  useEffect(() => {
    if (!open) return;
    function escape(event) { if (event.key === 'Escape') setOpen(false); }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  return <div className="shell">
    {open && <button className="backdrop" aria-label="Đóng điều hướng" onClick={() => setOpen(false)} />}
    <aside className={open ? 'sidebar open' : 'sidebar'} id="sidebar">
      <NavLink className="brand" to="/" onClick={() => setOpen(false)}>
        <span className="brand-mark"><Moon size={24} /></span>
        <span><strong>BlueMoon</strong><small>Quản lý chung cư</small></span>
      </NavLink>
      {session && <nav aria-label="Điều hướng chính">
        <NavigationLink item={overview} close={() => setOpen(false)} />
        {groups.map(({ title, modules }) => <div className="nav-group" key={title}>
          <p>{title}</p>
          {modules.filter((item) => !item.adminOnly || session?.authorities.includes("ROLE_ADMIN")).map((item) => <NavigationLink key={item.path} item={item} close={() => setOpen(false)} />)}
        </div>)}
      </nav>}
      <div className="sidebar-foot"><Building2 size={17} /> Ban quản trị BlueMoon</div>
    </aside>
    <div className="workspace">
      <header>
        <div className="header-title">
          <button className="menu" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open}
            aria-controls="sidebar" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          <span className="breadcrumb">Không gian quản trị</span>
          <span className="breadcrumb">/</span><strong>{title}</strong>
        </div>
        {session ? <div className="account-header-actions"><Link className="account-header-name" to="/ho-so">{session.displayName}</Link><button className="outline" onClick={onLogout}><LogOut size={17} /> Đăng xuất</button></div>
          : <Link className="outline" to="/dang-nhap"><LogIn size={17} /> Đăng nhập</Link>}
      </header>
      <main id="main-content"><PendingPaymentPanel /><Outlet /></main>
    </div>
  </div>;
}
