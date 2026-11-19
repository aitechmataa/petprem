import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, ClipboardList, Home, MessageCircle, PawPrint, Plus, Shield, Stethoscope, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { CitySelect } from "@/components/LocationFields";
import { api } from "@/lib/api";

function useUnread(user) {
  const [count, setCount] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (!user) { setCount(0); return undefined; }
    const load = () => api.get("/threads/unread-count").then((r) => setCount(r.data.count)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [user, location.pathname]);
  return count;
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" data-testid="brand-logo">
      <span className="w-9 h-9 rounded-xl bg-brand text-white grid place-items-center"><PawPrint className="w-5 h-5" /></span>
      <span className="text-xl font-extrabold tracking-tight text-ink">Pet<span className="text-brand">Prem</span></span>
    </Link>
  );
}

const DESKTOP_LINKS = [
  { to: "/", label: "Feed", end: true },
  { to: "/alerts", label: "Lost / Found" },
  { to: "/tasks", label: "Tasks" },
  { to: "/directory", label: "Directory" },
  { to: "/messages", label: "Messages" },
];

function TopBar({ unread }) {
  const { user, city, setCity } = useAuth();
  return (
    <header className="sticky top-0 z-40 bg-canvas/85 backdrop-blur-xl border-b border-line">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
        <Logo />
        <nav className="hidden md:flex items-center gap-1 ml-6">
          {DESKTOP_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} data-testid={`desktop-nav-${l.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
              className={({ isActive }) => `px-3.5 py-2 rounded-full text-sm font-semibold transition-colors ${isActive ? "bg-brand-soft text-brand" : "text-ink2 hover:text-ink"}`}>
              {l.label}{l.to === "/messages" && unread > 0 ? ` (${unread})` : ""}
            </NavLink>
          ))}
          {user?.is_staff && (
            <NavLink to="/admin" data-testid="desktop-nav-admin"
              className={({ isActive }) => `px-3.5 py-2 rounded-full text-sm font-semibold ${isActive ? "bg-brand-soft text-brand" : "text-ink2 hover:text-ink"}`}>Admin</NavLink>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <CitySelect value={city} onChange={setCity} allowAll testid="header-city-select" className="h-10 w-[132px] text-sm" />
          <Link to="/messages" className="md:hidden relative p-2 rounded-full hover:bg-subtle" data-testid="header-messages-btn" aria-label="Messages">
            <MessageCircle className="w-5 h-5 text-ink" />
            {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-urgent text-white text-[10px] font-bold grid place-items-center" data-testid="header-unread-badge">{unread}</span>}
          </Link>
          <Link to="/post" className="hidden md:inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-brand text-white text-sm font-bold shadow-fab hover:bg-brand-hover transition-colors" data-testid="desktop-post-btn">
            <Plus className="w-4 h-4" /> Post Alert / Task
          </Link>
          {user ? (
            <Link to="/profile" className="hidden md:block text-sm font-semibold text-ink2 hover:text-ink" data-testid="desktop-profile-link">{user.name?.split(" ")[0]}</Link>
          ) : (
            <Link to="/login" className="hidden md:block text-sm font-semibold text-brand" data-testid="desktop-signin-link">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}

const TABS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/alerts", label: "Alerts", icon: Bell },
  { to: "/tasks", label: "Tasks", icon: ClipboardList },
  { to: "/post", label: "Post", icon: Plus, fab: true },
  { to: "/profile", label: "Profile", icon: User },
];

function BottomNav() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-xl border-t border-line safe-bottom" data-testid="bottom-nav">
      <div className="grid grid-cols-5 h-16">
        {TABS.map(({ to, label, icon: Icon, end, fab }) => (
          <NavLink key={to} to={to} end={end} data-testid={`bottom-nav-${label.toLowerCase()}`}
            className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${isActive ? "text-brand" : "text-ink3"}`}>
            {fab ? (
              <span className="w-11 h-11 -mt-1 rounded-2xl bg-brand text-white grid place-items-center shadow-fab"><Icon className="w-5 h-5" /></span>
            ) : (
              <Icon className="w-5 h-5" />
            )}
            {!fab && label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function QuickLinks() {
  const { user } = useAuth();
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar">
      <Link to="/directory" className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink2" data-testid="quick-directory-link">
        <Stethoscope className="w-3.5 h-3.5 text-palm" /> Vets, Groomers & Boarding
      </Link>
      {user?.is_staff && (
        <Link to="/admin" className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink2" data-testid="quick-admin-link">
          <Shield className="w-3.5 h-3.5 text-brand" /> Admin panel
        </Link>
      )}
    </div>
  );
}

export function AppShell() {
  const { user } = useAuth();
  const unread = useUnread(user);
  return (
    <div className="min-h-screen">
      <TopBar unread={unread} />
      <main className="max-w-6xl mx-auto px-4 pt-4 pb-28 md:pb-12">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
