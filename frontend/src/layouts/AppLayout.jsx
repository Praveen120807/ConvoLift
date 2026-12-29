import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AudioLines,
  ClipboardCheck,
  FileText,
  FileUser,
  LayoutDashboard,
  LogOut,
  Mic,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useSession } from '../context/SessionContext';
import { cn } from '../utils/cn';

const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    description: 'Overview & next steps',
    icon: LayoutDashboard,
    mobile: false,
  },
  {
    to: '/record',
    label: 'Record',
    description: 'Practice studio',
    icon: Mic,
    mobile: true,
  },
  {
    to: '/test',
    label: 'Test',
    description: 'Live AI assessment',
    icon: ClipboardCheck,
    mobile: false,
  },
  {
    to: '/report',
    label: 'Report',
    description: 'Feedback card',
    icon: FileText,
    mobile: true,
  },
  {
    to: '/progress',
    label: 'Progress',
    description: 'History & trends',
    icon: TrendingUp,
    mobile: true,
  },
  {
    to: '/resume',
    label: 'Resume',
    description: 'PDF & skill match',
    icon: FileUser,
    mobile: true,
  },
  {
    to: '/questions',
    label: 'Questions',
    description: 'GLM generator',
    icon: Sparkles,
    mobile: true,
  },
  {
    to: '/voice-studio',
    label: 'Voice Studio',
    description: 'Personalized speech generation',
    icon: AudioLines,
    mobile: false,
  },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) => item.mobile);

const getInitials = (name, email) => {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
};

export function AppLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { clearAllUserData } = useSession();

  const displayName = user?.name || user?.email || 'Account';
  const initials = getInitials(user?.name, user?.email);

  const handleLogout = () => {
    clearAllUserData();
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-[#0e1528]/95 backdrop-blur-md md:flex">
        <div className="border-b border-border/70 px-5 py-5">
          <NavLink to="/dashboard" className="block focus:outline-none">
            <BrandLogo showTagline />
          </NavLink>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
        >
          <p className="px-3 pb-2 text-[10px] font-semibold tracking-widest text-ink-muted uppercase">
            Workspace
          </p>
          {NAV_ITEMS.map(({ to, label, description, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-all duration-150',
                  isActive
                    ? 'border-accent-border/45 bg-accent-soft/85 text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                    : 'border-transparent text-ink-secondary hover:bg-surface-subtle/80 hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="bg-brand-gradient absolute inset-y-2 left-0 w-[3px] rounded-full" />
                  )}
                  <Icon
                    className={cn(
                      'h-[17px] w-[17px] shrink-0 transition-colors',
                      isActive
                        ? 'text-[#c4b5fd]'
                        : 'text-ink-muted group-hover:text-ink'
                    )}
                    strokeWidth={isActive ? 2 : 1.75}
                  />
                  <div className="min-w-0">
                    <div
                      className={cn(
                        'leading-none',
                        isActive ? 'font-semibold text-ink' : 'font-medium'
                      )}
                    >
                      {label}
                    </div>
                    <div className="mt-1 truncate text-[11px] text-ink-muted">
                      {description}
                    </div>
                  </div>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Authenticated User Footer */}
        <div className="space-y-2.5 border-t border-border/70 p-3.5">
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-surface/60 px-2.5 py-2">
            <div className="bg-brand-gradient flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white/10">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">
                {displayName}
              </p>
              {user?.email && (
                <p className="truncate text-[11px] text-ink-muted">{user.email}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border/80 bg-surface px-3 py-2 text-xs font-medium text-ink-secondary transition-all duration-150 hover:border-border-strong hover:bg-surface-subtle hover:text-ink"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-[#0e1528]/95 px-4 backdrop-blur-md md:hidden">
        <NavLink to="/dashboard">
          <BrandLogo compact />
        </NavLink>
        <div className="flex items-center gap-2">
          <NavLink
            to="/test"
            className={({ isActive }) =>
              cn(
                'rounded-lg border p-1.5 transition-colors',
                isActive
                  ? 'border-cyan-border bg-cyan-soft text-cyan'
                  : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              )
            }
            aria-label="Test Assessment"
            title="ConvoLift Test"
          >
            <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
          </NavLink>
          <NavLink
            to="/voice-studio"
            className={({ isActive }) =>
              cn(
                'rounded-lg border p-1.5 transition-colors',
                isActive
                  ? 'border-accent-border bg-accent-soft text-[#c4b5fd]'
                  : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              )
            }
            aria-label="Voice Studio"
            title="Voice Studio"
          >
            <AudioLines className="h-3.5 w-3.5" strokeWidth={1.75} />
          </NavLink>
          <div
            className="bg-brand-gradient flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white"
            title={displayName}
          >
            {initials}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-border bg-surface p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-screen pb-24 md:pl-64 md:pb-12">
        <div className="animate-fade-in mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation (5 items, safe-area aware) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-[#0e1528]/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5">
          {MOBILE_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors',
                  isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="bg-brand-gradient absolute top-0 h-0.5 w-8 rounded-full" />
                  )}
                  <Icon
                    className={cn(
                      'h-[18px] w-[18px]',
                      isActive ? 'text-accent' : 'text-ink-muted'
                    )}
                    strokeWidth={isActive ? 2.2 : 1.75}
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
