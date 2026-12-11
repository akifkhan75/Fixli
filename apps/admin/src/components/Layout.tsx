import { useEffect, useMemo, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, CheckCircle, AlertTriangle, Briefcase, LogOut, Users, Activity, CreditCard,
  ShieldAlert, Star, Settings, UserCog, ScrollText, KeyRound, Hammer, Repeat, MapPin, Radar,
  Sparkles, Menu, X,
} from 'lucide-react';
import { useAuth } from '../auth';
import { useStaff } from '../staff';
import ThemeToggle from './ThemeToggle';
import { useTheme } from '../theme';
import './Layout.css';

type Badge = 'verification' | 'dispute' | 'incident' | 'settlement';

export const NAV: { name: string; path: string; icon: typeof Users; permission: string; badge?: Badge; group: string }[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view', group: 'Overview' },
  { name: 'Jobs', path: '/jobs', icon: Activity, permission: 'jobs.read', group: 'Operations' },
  { name: 'Projects', path: '/projects', icon: Hammer, permission: 'projects.read', group: 'Operations' },
  { name: 'Recurring jobs', path: '/recurring', icon: Repeat, permission: 'recurring.manage', group: 'Operations' },
  { name: 'Users', path: '/users', icon: Users, permission: 'users.read', group: 'People' },
  { name: 'Verifications', path: '/verifications', icon: CheckCircle, permission: 'verification.read', badge: 'verification', group: 'People' },
  { name: 'Safety', path: '/safety', icon: ShieldAlert, permission: 'safety.read', badge: 'incident', group: 'Trust & safety' },
  { name: 'Disputes', path: '/disputes', icon: AlertTriangle, permission: 'disputes.read', badge: 'dispute', group: 'Trust & safety' },
  { name: 'Signals', path: '/signals', icon: Radar, permission: 'safety.read', group: 'Trust & safety' },
  { name: 'Reviews', path: '/reviews', icon: Star, permission: 'reviews.moderate', group: 'Trust & safety' },
  { name: 'Finance', path: '/finance', icon: CreditCard, permission: 'finance.read', badge: 'settlement', group: 'Money' },
  { name: 'Service catalogue', path: '/catalogue', icon: Briefcase, permission: 'catalog.read', group: 'Catalogue' },
  { name: 'Service areas', path: '/areas', icon: MapPin, permission: 'config.read', group: 'Catalogue' },
  { name: 'AI', path: '/ai', icon: Sparkles, permission: 'ai.read', group: 'Intelligence' },
  { name: 'Settings', path: '/settings', icon: Settings, permission: 'config.read', group: 'Platform' },
  { name: 'Audit log', path: '/audit', icon: ScrollText, permission: 'audit.read', group: 'Platform' },
  { name: 'Staff & access', path: '/staff', icon: UserCog, permission: 'staff.manage', group: 'Access' },
];

export default function Layout() {
  const { user, signOut } = useAuth();
  const { can, badges, toasts, dismissToast, live, me } = useStaff();
  const { resolved } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = NAV.filter((i) => can(i.permission));
  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, typeof items>();
    for (const item of items) {
      if (!map.has(item.group)) {
        order.push(item.group);
        map.set(item.group, []);
      }
      map.get(item.group)!.push(item);
    }
    return order.map((name) => ({ name, items: map.get(name)! }));
  }, [items]);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  return (
    <div className={`layout-container ${menuOpen ? 'nav-open' : ''}`}>
      <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-hidden={!menuOpen} />
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="logo-container">
            <img
              className="logo-wordmark"
              src={resolved === 'dark' ? '/logo-dark.png?v=3' : '/logo-light.png?v=3'}
              alt="Trova"
              height={36}
            />
            <p className="admin-badge">Staff console</p>
          </div>
          <button className="sidebar-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={18} /></button>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {me && !items.length ? (
            <p className="nav-empty">Your account has no staff roles yet. Ask a Super Admin.</p>
          ) : null}
          {groups.map((group) => (
            <div key={group.name} className="nav-group">
              <p className="nav-group-label">{group.name}</p>
              {group.items.map((item) => (
                <NavLink key={item.name} to={item.path} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <item.icon className="nav-icon" size={18} />
                  <span>{item.name}</span>
                  {item.badge && badges[item.badge] ? (
                    <span className="nav-count" aria-label={`${badges[item.badge]} new`}>{badges[item.badge]}</span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink to="/account" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <KeyRound className="nav-icon" size={18} /><span>My account</span>
          </NavLink>
          <button className="nav-link logout-btn" onClick={signOut}>
            <LogOut className="nav-icon" size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
            <div className={`live-dot ${live ? 'on' : ''}`} title={live ? 'Live: new items appear as they happen' : 'Not live: reconnecting; refresh pages to see new items'}>
              {live ? 'Live' : 'Reconnecting…'}
            </div>
          </div>
          <div className="topbar-actions">
            <ThemeToggle />
            <div className="user-profile" title={user?.email ?? undefined}>
              <div className="avatar">{(user?.name ?? 'A').charAt(0).toUpperCase()}</div>
              <div className="user-info">
                <span className="user-name">{user?.name}</span>
                <span className="user-role">{me?.adminRoles.join(' · ') || user?.email}</span>
              </div>
            </div>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>

      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <button className="toast-link" onClick={() => { dismissToast(t.id); navigate(t.to); }}>{t.text}</button>
            <button className="toast-close" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
