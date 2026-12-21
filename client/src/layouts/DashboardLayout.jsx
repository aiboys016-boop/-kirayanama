import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard, DoorOpen, Users, UserCog, Banknote, Wrench, Megaphone,
  ClipboardList, UtensilsCrossed, FileBarChart, Bell, LogOut, Menu, X,
  Home, User, FileText, ChevronDown, Wallet, UserPlus, HandCoins, Loader2,
  BedDouble, CalendarCheck, Settings as SettingsIcon, Hammer, ClipboardCheck, CalendarClock, Package, ListChecks, FileSignature, Trash2, ShieldCheck, CreditCard, Search, ScrollText,
  Sun, QrCode, MoreHorizontal, SlidersHorizontal, Globe2, Building2,
} from 'lucide-react';
import { useLang, LangToggle } from '../lib/i18n.jsx';
import { pgDisplayName, getPublicConfig, isDemoSession } from '../lib/demo';
import { useAuth } from '../context/AuthContext';
import { api, assetUrl } from '../api/client';
import { LogoMark } from '../components/brand/Logo';
import BusinessSwitcher from '../components/business/BusinessSwitcher';
import ThemeToggle from '../components/ThemeToggle';
import CommandPalette, { openCommandPalette } from '../components/CommandPalette';

const NAV = {
  admin: [
    { to: '/admin', label: 'Today', icon: Sun, end: true },
    { to: '/admin/overview', label: 'Analytics', icon: LayoutDashboard },
    { to: '/admin/join-qr', label: 'Join QR', icon: QrCode },
    { group: 'Property' },
    { to: '/admin/rooms', label: 'Rooms', icon: DoorOpen },
    { to: '/admin/occupancy', label: 'Occupancy', icon: BedDouble },
    { to: '/admin/maintenance', label: 'Maintenance', icon: Hammer },
    { to: '/admin/assets', label: 'Assets', icon: Package },
    { to: '/admin/inspections', label: 'Inspections', icon: ClipboardCheck },
    { group: 'People' },
    { to: '/admin/tenants', label: 'Tenants', icon: Users },
    { to: '/admin/leads', label: 'Leads', icon: UserPlus },
    { to: '/admin/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/admin/staff', label: 'Staff', icon: UserCog },
    { to: '/admin/attendance', label: 'Attendance', icon: CalendarClock },
    { to: '/admin/access', label: 'Staff Access', icon: ShieldCheck },
    { to: '/admin/visitors', label: 'Visitors', icon: ClipboardList },
    { group: 'Money' },
    { to: '/admin/rents', label: 'Rent & Payments', icon: Banknote },
    { to: '/admin/expenses', label: 'Expenses & P&L', icon: Wallet },
    { to: '/admin/settlements', label: 'Settlements', icon: HandCoins },
    { to: '/admin/approvals', label: 'Approvals', icon: ListChecks },
    { to: '/admin/billing', label: 'Billing & Plan', icon: CreditCard },
    { group: 'Operations' },
    { to: '/admin/complaints', label: 'Complaints', icon: Wrench },
    { to: '/admin/agreements', label: 'Agreements', icon: FileSignature },
    { to: '/admin/notices', label: 'Notices', icon: Megaphone },
    { to: '/admin/food-menu', label: 'Food Menu', icon: UtensilsCrossed },
    { to: '/admin/reports', label: 'Reports', icon: FileBarChart },
    { group: 'System' },
    { to: '/admin/businesses', label: 'Businesses', icon: Building2 },
    { to: '/admin/settings', label: 'Settings', icon: SettingsIcon },
    { to: '/admin/audit', label: 'Audit log', icon: ScrollText },
    { to: '/admin/recyclebin', label: 'Recycle bin', icon: Trash2 },
  ],
  tenant: [
    { to: '/tenant', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/tenant/room', label: 'My Room', icon: Home },
    { to: '/tenant/rent', label: 'My Rent', icon: Banknote },
    { to: '/tenant/complaints', label: 'Complaints', icon: Wrench },
    { to: '/tenant/visitors', label: 'Visitors', icon: ClipboardList },
    { to: '/tenant/food-menu', label: 'Food Menu', icon: UtensilsCrossed },
    { to: '/tenant/notices', label: 'Notices', icon: Megaphone },
    { to: '/tenant/documents', label: 'Documents', icon: FileText },
    { to: '/tenant/agreement', label: 'Agreement', icon: FileSignature },
    { to: '/tenant/profile', label: 'Profile', icon: User },
  ],
  staff: [
    { to: '/staff', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/staff/complaints', label: 'My Tasks', icon: Wrench },
    { to: '/staff/visitors', label: 'Visitor Log', icon: ClipboardList },
    { to: '/staff/approvals', label: 'Approvals', icon: ListChecks },
    { to: '/staff/notices', label: 'Notices', icon: Megaphone },
    { to: '/staff/profile', label: 'Profile', icon: User },
  ],
};

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 10 } });
      setItems(data.data.notifications);
      setUnread(data.data.unreadCount);
    } catch { /* silent */ }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const markAll = async () => { await api.put('/notifications/read-all'); load(); };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-brand-50 hover:text-brand-600 transition-colors dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-sun-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-sidebar">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-ink-200 shadow-pop z-50 overflow-hidden animate-pop-in dark:bg-surface dark:border-white/10">
          <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100 dark:border-white/10">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
            {unread > 0 && <button onClick={markAll} className="text-xs font-semibold text-brand-600 hover:text-brand-700">Mark all read</button>}
          </div>
          <div className="max-h-80 overflow-y-auto scrollbar-thin">
            {items.length === 0 ? (
              <div className="text-center py-10">
                <Bell className="w-8 h-8 text-ink-200 mx-auto mb-2" />
                <p className="text-sm text-slate-400">You're all caught up</p>
              </div>
            ) : items.map((n) => (
              <button
                key={n._id}
                onClick={async () => { await api.put(`/notifications/${n._id}/read`).catch(() => {}); setOpen(false); if (n.link) navigate(n.link); load(); }}
                className={`w-full text-left px-4 py-3 border-b border-ink-100/70 hover:bg-ink-50 transition-colors dark:border-white/5 dark:hover:bg-white/5 ${!n.isRead ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''}`}
              >
                <div className="flex items-start gap-2">
                  {!n.isRead && <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />}
                  <div className={n.isRead ? 'pl-3.5' : ''}>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const ROLE_LABEL = { admin: 'Owner', tenant: 'Resident', staff: 'Staff' };
const roleLabel = (u) => (u?.role === 'admin' && u?.managerProfile ? 'Manager' : ROLE_LABEL[u?.role] || u?.role);
// A Manager / Warden runs the PG but some screens stay with the owner.
const OWNER_ONLY_NAV = ['/admin/billing', '/admin/settings', '/admin/audit', '/admin/platform'];
const MONEY_NAV = ['/admin/expenses', '/admin/settlements', '/admin/reports', '/admin/overview'];
const allowedFor = (u) => (item) => {
  if (!item.to || !(u?.role === 'admin' && u?.managerProfile)) return true;
  if (OWNER_ONLY_NAV.includes(item.to)) return false;
  if (!u.managerProfile.canSeeMoney && MONEY_NAV.includes(item.to)) return false;
  return true;
};

/* Kirayanama Simple mode — the owner's whole month fits in these 6 screens
   (+ a few "also useful" ones). "All features" reveals the full Kirayanama set. */
const SIMPLE_ADMIN = [
  { group: 'nav.group.daily' },
  { to: '/admin', k: 'nav.today', icon: Sun, end: true, tab: true },
  { to: '/admin/occupancy', k: 'nav.beds', short: 'nav.bedsShort', icon: BedDouble, tab: true },
  { to: '/admin/tenants', k: 'nav.tenants', icon: Users, tab: true },
  { to: '/admin/rents', k: 'nav.rent', icon: Banknote, tab: true },
  { to: '/admin/expenses', k: 'nav.expenses', icon: Wallet },
  { to: '/admin/settings', k: 'nav.settings', icon: SettingsIcon },
  { group: 'nav.group.extra' },
  { to: '/admin/complaints', k: 'nav.complaints', icon: Wrench },
  { to: '/admin/settlements', k: 'nav.settlements', icon: HandCoins },
  { to: '/admin/food-menu', k: 'nav.food', icon: UtensilsCrossed },
  { to: '/admin/notices', k: 'nav.notices', icon: Megaphone },
  { to: '/admin/join-qr', k: 'nav.joinqr', icon: QrCode },
  { to: '/admin/billing', k: 'nav.billing', icon: CreditCard },
  { to: '/admin/businesses', k: 'nav.businesses', icon: Building2 },
];
const TENANT_TABS = [
  { to: '/tenant', k: 'tnav.home', icon: Home, end: true },
  { to: '/tenant/rent', k: 'tnav.rent', icon: Banknote },
  { to: '/tenant/complaints', k: 'tnav.complaints', icon: Wrench },
  { to: '/tenant/food-menu', k: 'tnav.food', icon: UtensilsCrossed },
];
const ADV_KEY = 'kirayanama-advanced';

/** Phone bottom tab bar — big thumb targets, the 4 most-used screens + More. */
function TabBar({ items, onMore, moreLabel }) {
  return (
    <nav className="select-none lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:bg-sidebar dark:border-white/10" aria-label="Main">
      <div className="grid grid-cols-5">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-semibold transition-colors ${isActive ? 'text-brand-600 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'}`}>
            {({ isActive }) => (<>
              <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isActive ? 'bg-brand-50 dark:bg-white/10' : ''}`}><Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 2} /></span>
              <span className="truncate max-w-[72px]">{label}</span>
            </>)}
          </NavLink>
        ))}
        <button onClick={onMore} className="flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="flex h-7 w-12 items-center justify-center rounded-full"><MoreHorizontal className="h-[19px] w-[19px]" /></span>
          {moreLabel}
        </button>
      </div>
    </nav>
  );
}

function NavItem({ item, onPick }) {
  const { to, label, icon: Icon, end } = item;
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onPick}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 px-3 py-2 rounded-xl text-[14px] font-medium transition-colors duration-150 ${
          isActive
            ? 'text-brand-700 dark:text-white'
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-zinc-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {/* One shared highlight that glides to whichever item is active */}
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 rounded-xl bg-brand-50 ring-1 ring-inset ring-brand-100 dark:bg-white/[0.07] dark:ring-white/[0.06]"
              transition={{ type: 'spring', stiffness: 520, damping: 40, mass: 0.8 }}
            >
              <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-brand-600 dark:bg-brand-300" />
            </motion.span>
          )}
          <Icon className={`relative w-[18px] h-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-brand-600 dark:text-brand-300' : 'text-slate-400 group-hover:text-slate-600 dark:text-zinc-500'}`} strokeWidth={isActive ? 2.3 : 2} />
          <span className={`relative truncate ${isActive ? 'font-semibold' : ''}`}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Admin-only strip under the topbar: trial countdown / lapsed-subscription alert. */
function SubscriptionBanner() {
  const { user } = useAuth();
  const location = useLocation();
  const [billing, setBilling] = useState(null);

  useEffect(() => {
    if (user?.role !== 'admin' || user?.managerProfile) return; // plan is the owner's business
    api.get('/billing')
      .then(({ data }) => setBilling(data.data))
      .catch(() => {}); // legacy accounts without an org — no banner
  }, [user?.role]);

  if (!billing || location.pathname === '/admin/billing') return null;

  if (billing.state === 'expired') {
    return (
      <div className="flex items-center justify-center gap-3 bg-red-600 px-4 py-2 text-sm font-medium text-white">
        Your subscription has ended — your data is safe, but changes are locked.
        <NavLink to="/admin/billing" className="rounded-lg bg-white/20 px-2.5 py-1 font-semibold hover:bg-white/30">Renew now</NavLink>
      </div>
    );
  }
  if (billing.state === 'trialing' && billing.daysLeft <= 7) {
    return (
      <div className="flex items-center justify-center gap-3 bg-brand-600 px-4 py-2 text-sm font-medium text-white">
        {billing.daysLeft} day{billing.daysLeft === 1 ? '' : 's'} left in your free trial.
        <NavLink to="/admin/billing" className="rounded-lg bg-white/20 px-2.5 py-1 font-semibold hover:bg-white/30">Choose a plan</NavLink>
      </div>
    );
  }
  return null;
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const menuRef = useRef(null);
  const { t } = useLang();
  const [advanced, setAdvanced] = useState(() => { try { return localStorage.getItem(ADV_KEY) === '1'; } catch { return false; } });
  const [demo, setDemo] = useState(false);
  useEffect(() => { getPublicConfig().then((c) => setDemo(!!c.demo && isDemoSession())); }, []);
  const toggleAdvanced = () => setAdvanced((a) => { const n = !a; try { localStorage.setItem(ADV_KEY, n ? '1' : '0'); } catch { /* ignore */ } return n; });
  const simple = user?.role === 'admin' && !advanced;
  // Seller console link — only for emails in the server's PLATFORM_ADMIN_EMAILS.
  const [platform, setPlatform] = useState(false);
  const [orgName, setOrgName] = useState('');
  useEffect(() => {
    if (!user?._id) return;
    api.get('/auth/me').then(({ data }) => {
      setPlatform(!!data.data.platformAdmin);
      setOrgName(data.data.pgName || '');
    }).catch(() => {});
  }, [user?._id]);
  const platformItem = platform ? [{ group: 'Kirayanama' }, { to: '/admin/platform', label: 'Platform — all PGs', icon: Globe2 }] : [];
  const nav = [
    ...(simple
      ? SIMPLE_ADMIN.map((n) => (n.group ? { group: t(n.group) } : { ...n, label: t(n.k) }))
      : (NAV[user?.role] || [])),
    ...platformItem,
  ].filter(allowedFor(user));
  const tabs = user?.role === 'admin'
    ? SIMPLE_ADMIN.filter((n) => n.tab).filter(allowedFor(user)).map((n) => ({ ...n, label: t(n.short || n.k) }))
    : user?.role === 'tenant' ? TENANT_TABS.map((n) => ({ ...n, label: t(n.k) })) : null;
  const pgName = pgDisplayName(orgName);

  useEffect(() => {
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setUserMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Each new page starts at the top (no landing mid-way down a long list).
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);

  // Once the app is idle, quietly download the pages people open most, so
  // tapping a tab never shows a loading spinner.
  useEffect(() => {
    const role = user?.role;
    if (!role) return undefined;
    const load = () => {
      const jobs = role === 'admin'
        ? [() => import('../pages/admin/Today.jsx'), () => import('../pages/admin/Occupancy.jsx'), () => import('../pages/admin/Tenants.jsx'), () => import('../pages/admin/Rents.jsx'), () => import('../pages/admin/Expenses.jsx'), () => import('../pages/admin/Settings.jsx')]
        : role === 'tenant'
          ? [() => import('../pages/tenant/Dashboard.jsx'), () => import('../pages/tenant/MyRent.jsx'), () => import('../pages/tenant/Complaints.jsx'), () => import('../pages/tenant/FoodMenu.jsx')]
          : [() => import('../pages/staff/Dashboard.jsx'), () => import('../pages/staff/Complaints.jsx'), () => import('../pages/staff/Visitors.jsx')];
      jobs.forEach((j) => j().catch(() => {}));
    };
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
    const id = idle(load);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, [user?.role]);

  const handleLogout = async () => { await logout(); navigate('/login'); };
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  // Notification bell
  const [notifs, setNotifs] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const loadNotifs = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifs(data.data.notifications || []);
    } catch { /* silent */ }
  }, []);
  useEffect(() => { loadNotifs(); }, [loadNotifs, location.pathname]);
  useEffect(() => {
    const close = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const unread = notifs.filter((n) => !n.isRead).length;
  const markAllRead = async () => {
    try { await api.put('/notifications/read-all'); setNotifs((n) => n.map((x) => ({ ...x, isRead: true }))); } catch {}
  };

  return (
    <div className="min-h-screen flex">
      <CommandPalette nav={nav.filter((n) => !n.group)} role={user?.role} />
      {sidebarOpen && <div className="fixed inset-0 bg-slate-900/40 z-30 animate-[kt-fade_.2s_ease-out] lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar — clean light SaaS rail; deep surface in dark mode */}
      <aside className={`fixed lg:sticky top-0 h-screen w-[264px] bg-white border-r border-slate-200/80 z-40 flex flex-col transition-transform duration-200 dark:bg-sidebar dark:border-white/[0.06] ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-5">
          <LogoMark size={38} />
          <div className="min-w-0">
            <p className="font-extrabold text-slate-900 leading-tight tracking-tight text-[16.5px] dark:text-white">Kirayanama</p>
            <p className="text-[11px] text-slate-500 font-medium truncate max-w-[150px] dark:text-zinc-400" title={pgName}>{pgName}</p>
          </div>
          <button className="ml-auto lg:hidden text-slate-400 hover:text-slate-700" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X className="w-5 h-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 pt-2 pb-4 space-y-0.5">
          {nav.map((item) => (item.group ? (
            <p key={item.group} className="px-3 pt-3.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 select-none dark:text-zinc-600">
              {item.group}
            </p>
          ) : (
            <NavItem key={item.to} item={item} onPick={() => setSidebarOpen(false)} />
          )))}
        </nav>

        {user?.role === 'admin' && (
          <div className="px-3 pb-2">
            <button onClick={toggleAdvanced} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-semibold text-slate-600 border border-dashed border-slate-300 hover:border-brand-400 hover:text-brand-700 transition-colors dark:text-zinc-300 dark:border-white/15">
              <SlidersHorizontal className="w-4 h-4" /> {advanced ? t('nav.simple') : t('nav.advanced')}
            </button>
          </div>
        )}
        <div className="px-3 py-2.5 border-t border-slate-200/80 dark:border-white/[0.06]">
          <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
            {user?.profileImage
              ? <img src={assetUrl(user.profileImage)} alt={user?.name || ''} className="w-9 h-9 rounded-full object-cover shrink-0" />
              : <div className="w-9 h-9 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center shrink-0">{initials}</div>}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 truncate dark:text-zinc-100">{user?.name}</p>
              <p className="text-[11px] text-slate-500 truncate">{roleLabel(user)}</p>
            </div>
            <button onClick={handleLogout} title="Log out" aria-label="Log out" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="select-none h-16 bg-[#f7f6f2] border-b border-slate-200/80 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 lg:px-6 sticky top-0 z-20 dark:bg-sidebar dark:border-white/10">
          <button className="lg:hidden text-slate-500 hover:text-slate-800 dark:text-slate-300" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu className="w-6 h-6" /></button>
          {/* Command palette trigger */}
          <button
            onClick={openCommandPalette}
            className="group flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2.5 h-9 text-sm text-zinc-400 transition-colors hover:border-zinc-400 hover:text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20"
            aria-label="Search (Command K)"
          >
            <Search className="w-4 h-4" />
            <span className="hidden lg:inline">Search…</span>
            <kbd className="hidden lg:inline rounded-md bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:bg-white/10">⌘K</kbd>
          </button>
          {demo && <span className="hidden md:inline-flex items-center rounded-full bg-gold-100 px-2.5 py-1 text-xs font-semibold text-gold-600">Demo</span>}
          {demo && user?.role === 'admin' && (
            <NavLink to="/register" className="inline-flex items-center whitespace-nowrap rounded-full bg-brand-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-brand-700">
              <span className="lg:hidden">Start free</span><span className="hidden lg:inline">Start your own PG — free</span>
            </NavLink>
          )}
          {/* Multi-business switcher — one owner, multiple PGs */}
          <BusinessSwitcher />
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <LangToggle />
            <span className="hidden md:inline-flex"><ThemeToggle /></span>
            <NotificationBell />
            <div className="hidden sm:block w-px h-6 bg-ink-200 mx-1 dark:bg-white/10" />
            {/* Notification bell */}
            <div className="relative" ref={notifRef}>
              <button onClick={() => setNotifOpen((o) => !o)} className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-brand-50 transition-colors dark:hover:bg-white/10">
                <Bell className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                {unread > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread}</span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-ink-200 shadow-pop z-50 dark:bg-surface dark:border-white/10 animate-pop-in">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-ink-100 dark:border-white/10">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Notifications</p>
                    {unread > 0 && <button onClick={markAllRead} className="text-xs font-semibold text-brand-600 hover:underline">Mark all read</button>}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifs.length === 0 ? (
                      <p className="px-4 py-6 text-center text-sm text-slate-400">No notifications yet</p>
                    ) : (
                      notifs.slice(0, 10).map((n) => (
                        <div key={n._id} className={`px-4 py-3 border-b border-ink-50 dark:border-white/5 hover:bg-ink-50 dark:hover:bg-white/5 ${!n.isRead ? 'bg-brand-50/40 dark:bg-brand-500/5' : ''}`}>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{n.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="relative" ref={menuRef}>
              <button onClick={() => setUserMenu((o) => !o)} className="flex items-center gap-2 pl-1 pr-1 sm:pl-1.5 sm:pr-2 h-10 rounded-full hover:bg-brand-50 transition-colors dark:hover:bg-white/10">
                {user?.profileImage
                  ? <img src={assetUrl(user.profileImage)} alt={user?.name || ''} className="w-8 h-8 rounded-full object-cover" />
                  : <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white text-xs font-bold flex items-center justify-center">{initials}</div>}
                <div className="hidden xl:block text-left">
                  <p className="max-w-[150px] truncate whitespace-nowrap text-sm font-semibold text-slate-800 leading-tight dark:text-slate-100">{user?.name}</p>
                  <p className="text-[10px] text-slate-400">{roleLabel(user)}</p>
                </div>
                <ChevronDown className="hidden sm:block w-4 h-4 text-slate-400" />
              </button>
              {userMenu && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl border border-ink-200 shadow-pop z-50 py-1.5 animate-pop-in dark:bg-surface dark:border-white/10">
                  <div className="px-4 py-2 border-b border-ink-100 mb-1 dark:border-white/10">
                    <p className="text-sm font-semibold text-slate-800 truncate dark:text-slate-100">{user?.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user?.email?.endsWith("@noemail.kirayanama.in") ? user?.phone : user?.email}</p>
                  </div>
                  <button onClick={() => { setUserMenu(false); navigate(`/${user.role}/profile`); }} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-ink-50 dark:text-slate-200 dark:hover:bg-white/5"><User className="w-4 h-4 text-slate-400" /> My Profile</button>
                  <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-rose-300 dark:hover:bg-rose-500/15"><LogOut className="w-4 h-4" /> Log out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <SubscriptionBanner />

        <main className={`flex-1 w-full p-4 lg:px-10 lg:py-8 2xl:px-14 ${tabs ? 'has-tabbar' : ''}`}>
          {/* Suspense lives INSIDE the layout so a lazy route chunk only swaps
              the content area — the sidebar/topbar never flash. AnimatePresence
              sequences the outgoing → incoming page for a smooth, flicker-free feel. */}
          <Suspense
            fallback={
              <div className="flex min-h-[55vh] items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-brand-300" />
              </div>
            }
          >
            {/* New page fades in straight away — no waiting for the old page
                to animate out, so tapping a tab feels instant. */}
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </Suspense>
        </main>
      </div>
      {tabs && <TabBar items={tabs} onMore={() => setSidebarOpen(true)} moreLabel={t('nav.more')} />}
    </div>
  );
}
