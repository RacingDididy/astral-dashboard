import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Package, Layers, Image, LogOut, Menu, X, ShoppingBag, ShieldCheck
} from 'lucide-react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/orders', label: 'Pesanan', icon: ShoppingBag },
  { path: '/products', label: 'Products', icon: Package },
  { path: '/ip-collections', label: 'IP Collections', icon: Layers },
  { path: '/banners', label: 'Banners', icon: Image },
];

const adminNavItems = [
  { path: '/admin-management', label: 'Kelola Admin', icon: ShieldCheck },
];

const pageNames = {
  '/': 'Dashboard Overview',
  '/orders': 'Manajemen Pesanan',
  '/products': 'Product Management',
  '/ip-collections': 'IP Collection Management',
  '/banners': 'Banner Management',
  '/admin-management': 'Kelola Admin',
};

export default function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentPage = pageNames[location.pathname] || 'Dashboard';

  return (
    <div className="app-layout">
      {sidebarOpen && (
        <div className="mobile-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo">
            <img src="/logo.png" alt="Astral Merch" className="sidebar-logo-img" />
            <span>Astral Merch</span>
            <span className="badge">ADMIN</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Menu</div>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <item.icon className="icon" />
              {item.label}
            </NavLink>
          ))}
          <div className="nav-section-label" style={{ marginTop: 12 }}>Pengaturan</div>
          {adminNavItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item nav-item-admin ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <item.icon className="icon" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="user-info">
              <img
                src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || user.email)}&background=7c3aed&color=fff&size=72`}
                alt=""
                className="user-avatar"
                referrerPolicy="no-referrer"
                onError={(e) => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || user.email)}&background=7c3aed&color=fff&size=72`; }}
              />
              <div>
                <div className="user-name">{user.displayName || 'Admin'}</div>
                <div className="user-email">{user.email}</div>
              </div>
            </div>
          )}
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="hamburger" onClick={() => setSidebarOpen(!sidebarOpen)}>
              {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <h2>{currentPage}</h2>
          </div>
          <div className="topbar-right">
            <button className="btn-logout" onClick={logout}>
              <LogOut size={16} />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
