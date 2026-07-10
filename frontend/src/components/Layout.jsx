import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const ZONES = [
  { to: '/', index: '01', label: 'Dashboard', roles: null },
  { to: '/employees', index: '02', label: 'Employees', roles: ['Employee'] },
  { to: '/importers', index: '03', label: 'Importers', roles: ['Employee'] },
  { to: '/marketing-agents', index: '04', label: 'Marketing Agents', roles: ['Employee', 'Importer'] },
  { to: '/geography', index: '05', label: 'Geography', roles: ['Employee'] },
  { to: '/user-types', index: '06', label: 'User Types', roles: ['Employee'] },
  { to: '/roles', index: '07', label: 'Roles', roles: ['Employee'] },
  { to: '/permissions', index: '08', label: 'Permissions', roles: ['Employee'] },
  { to: '/warehouses', index: '09', label: 'Warehouses', roles: ['Employee'] },
  { to: '/transporters', index: '10', label: 'Transporters', roles: ['Employee'] },
];

function initials(name) {
  if (!name) return '?';
  return name
    .split(/[\s@.]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');
}

export default function Layout({ title, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const visibleZones = ZONES.filter((z) => !z.roles || z.roles.includes(user?.userType));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="mark">WMS</span>
          <span className="sub">Directory</span>
        </div>

        <div className="nav-section-label">Zones</div>
        {visibleZones.map((z) => (
          <NavLink
            key={z.to}
            to={z.to}
            end={z.to === '/'}
            className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
          >
            <span className="zone-index">{z.index}</span>
            {z.label}
          </NavLink>
        ))}

        <div className="sidebar-foot">
          <NavLink to="/change-password" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
            <span className="zone-index">·</span>
            Change password
          </NavLink>
          <button
            className="nav-link"
            style={{ width: '100%', textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer' }}
            onClick={() => { logout(); navigate('/login'); }}
          >
            <span className="zone-index">·</span>
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <h2 className="topbar-title">{title}</h2>
          <div className="user-badge">
            <div>
              <div style={{ fontWeight: 600 }}>{user?.email}</div>
              <div style={{ color: 'var(--steel)', fontSize: 11.5 }}>{user?.userType}</div>
            </div>
            <div className="avatar">{initials(user?.email)}</div>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
