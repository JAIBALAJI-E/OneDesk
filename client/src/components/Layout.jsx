import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './common';

const NAV = [
  { to: '/', label: 'Home', icon: '⌂', end: true },
  { to: '/study', label: 'Study planner', icon: '✎' },
  { to: '/expenses', label: 'Expenses', icon: '₹' },
  { to: '/snippets', label: 'Snippet vault', icon: '{ }' },
  { to: '/portfolio', label: 'Portfolio', icon: '◆' },
];

/** App shell: sidebar on desktop, slide-out drawer on mobile. */
export function AppLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]); // close the drawer after navigating

  return (
    <div className={`shell ${open ? 'shell--open' : ''}`}>
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          ☰
        </button>
        <span className="brand">
          <span className="brand__mark" aria-hidden="true" /> OneDesk
        </span>
      </header>

      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar__brand">
          <span className="brand">
            <span className="brand__mark" aria-hidden="true" /> OneDesk
          </span>
          <button type="button" className="icon-btn sidebar__close" aria-label="Close menu" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav__link ${isActive ? 'is-active' : ''}`}>
              <span className="nav__icon" aria-hidden="true">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__user">
          <div className="avatar" aria-hidden="true">{user?.name?.[0]?.toUpperCase()}</div>
          <div className="sidebar__who">
            <strong>{user?.name}</strong>
            <span className="muted">@{user?.username}</span>
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

/** Only logged-in users; others go to /login and come back afterwards. */
export function ProtectedRoute() {
  const { isAuthenticated, initialising } = useAuth();
  const location = useLocation();
  if (initialising) return <Spinner label="Restoring your session…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Login/register: logged-in users go straight home. */
export function PublicOnlyRoute() {
  const { isAuthenticated, initialising } = useAuth();
  if (initialising) return <Spinner />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <Outlet />;
}
