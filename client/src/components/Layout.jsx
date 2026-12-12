import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Receipt, Wallet, PieChart, Lightbulb, Target, LogOut, Menu, X,
  ChevronLeft, ChevronRight, Sparkles, TrendingUp, Calculator, FileText, Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMonth } from '../context/MonthContext.jsx';
import { monthLabel, shiftMonth } from '../utils.js';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/budget', label: 'Budget', icon: Wallet },
  { to: '/analytics', label: 'Analytics', icon: PieChart },
  { to: '/insights', label: 'Insights', icon: Lightbulb },
  { to: '/prediction', label: 'Prediction', icon: TrendingUp },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/what-if', label: 'What-If Calculator', icon: Calculator },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/about', label: 'About & SDGs', icon: Info },
];

// Pages whose data depends on the selected month
const MONTH_PAGES = ['/dashboard', '/budget', '/analytics', '/insights', '/prediction', '/reports', '/what-if'];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { month, setMonth } = useMonth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const showMonth = MONTH_PAGES.includes(pathname);
  const initials = user.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-mark"><Sparkles size={18} /></span>
          <span>StudentSpend</span>
          <button className="icon-btn only-mobile" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <button className="nav-link logout" onClick={logout}><LogOut size={18} /> Log out</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn only-mobile" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="tagline">Spend Smart. Save Better. Stay in Control.</div>
          {showMonth && (
            <div className="month-picker">
              <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month">
                <ChevronLeft size={18} />
              </button>
              <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)}
                aria-label="Select month" />
              <span className="month-text">{monthLabel(month)}</span>
              <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month">
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
