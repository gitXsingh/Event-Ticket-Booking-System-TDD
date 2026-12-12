import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';

const links = [
  { to: '/events', label: 'Find events' },
  { to: '/my-tickets', label: 'My tickets' },
  { to: '/admin', label: 'Admin' },
];

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="app-frame">
      <header className="site-header">
        <div className="shell header-inner">
          <Link
            to="/"
            className="brand"
            aria-label="Ticket Booth home"
            onClick={() => setMenuOpen(false)}
          >
            <span className="brand-mark" aria-hidden="true">
              ▣
            </span>
            <span>Ticket Booth</span>
          </Link>
          <button
            className="menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="sr-only">Toggle navigation</span>
            {menuOpen ? '×' : '☰'}
          </button>
          <nav
            id="primary-navigation"
            className={`primary-nav ${menuOpen ? 'is-open' : ''}`}
            aria-label="Primary navigation"
          >
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}
            <NavLink to="/login" className="nav-link nav-login" onClick={() => setMenuOpen(false)}>
              Sign in
            </NavLink>
            <Button
              variant="ghost"
              className="theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? '☾' : '☀'}{' '}
              <span className="theme-toggle-label">{theme === 'light' ? 'Night' : 'Day'} mode</span>
            </Button>
          </nav>
        </div>
      </header>
      <main className="site-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="shell footer-inner">
          <span>Ticket Booth / event ticketing</span>
          <span>Built for finding your next night out.</span>
        </div>
      </footer>
    </div>
  );
}
