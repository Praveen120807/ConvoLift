import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { FileText, FileUser, LogOut, Mic, Sparkles, TrendingUp } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useSession } from '../context/SessionContext';
import { cn } from '../utils/cn';

const NAV_ITEMS = [
  {
    to: '/record',
    label: 'Record',
    description: 'Mock interviews',
    icon: Mic,
  },
  {
    to: '/report',
    label: 'Report',
    description: 'Feedback card',
    icon: FileText,
  },
  {
    to: '/progress',
    label: 'Progress',
    description: 'History & trends',
    icon: TrendingUp,
  },
  {
    to: '/resume',
    label: 'Resume',
    description: 'PDF & questions',
    icon: FileUser,
  },
  {
    to: '/questions',
    label: 'Questions',
    description: 'GLM generator',
    icon: Sparkles,
  },
];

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
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface md:flex">
        <div className="px-5 pt-6 pb-5">
          <BrandLogo showTagline />
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex-1 space-y-1 px-3 py-2"
        >
          <p className="px-3 pb-2 text-[11px] font-medium tracking-wider text-ink-muted uppercase">
            Workspace
          </p>
          {NAV_ITEMS.map(({ to, label, description, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-150',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-[18px] w-[18px] shrink-0 transition-colors',
                      isActive
                        ? 'text-accent'
                        : 'text-ink-muted group-hover:text-ink'
                    )}
                    strokeWidth={isActive ? 2 : 1.75}
                  />
                  <div className="min-w-0">
                    <div
                      className={cn(
                        'leading-none',
                        isActive ? 'font-semibold' : 'font-medium'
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
        <div className="space-y-2 border-t border-border p-4">
          <div className="flex items-center gap-3 rounded-lg px-1 py-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-xs font-semibold text-ink">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">
                {displayName}
              </p>
              {user?.email && (
                <p className="truncate text-xs text-ink-muted">{user.email}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-xs md:hidden">
        <BrandLogo compact />
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-subtle text-[11px] font-semibold text-ink"
            title={displayName}
          >
            {initials}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-border p-1.5 text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            aria-label="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="min-h-screen pb-24 md:pl-64 md:pb-12">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-xs md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors',
                  isActive ? 'text-accent' : 'text-ink-muted hover:text-ink'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute top-0 h-0.5 w-10 rounded-full bg-accent" />
                  )}
                  <Icon
                    className="h-[19px] w-[19px]"
                    strokeWidth={isActive ? 2.2 : 1.75}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
