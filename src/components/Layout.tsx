import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  FileCheck2,
  FolderKanban,
  Grid,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Send,
  ShieldCheck,
  Star,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatDateTime } from '../lib/api';
import { Avatar } from './UI';

export interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const PublicHeader: React.FC<{
  currentPath: string;
  navigate: (path: string) => void;
}> = ({ currentPath, navigate }) => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'freelancer'
        ? '/freelancer/dashboard'
        : '/client/dashboard';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand wordmark */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
        >
          Campus Freelance
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Main navigation">
          {[
            { label: 'Services', path: '/services' },
            { label: 'Freelancers', path: '/freelancers' },
            { label: 'Jobs', path: '/jobs' },
            { label: 'How It Works', path: '/#how-it-works' },
          ].map((item) => {
            const active = currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  if (item.path === '/#how-it-works') {
                    navigate('/');
                    setTimeout(() => {
                      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  } else {
                    navigate(item.path);
                  }
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-slate-900 border-blue-700'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action (+ mobile menu trigger on narrow screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate(user ? dashboardPath : '/login')}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {user ? 'Dashboard' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Open menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down nav */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {[
            { label: 'Home', path: '/' },
            { label: 'Browse Services', path: '/services' },
            { label: 'Browse Freelancers', path: '/freelancers' },
            { label: 'Browse Jobs', path: '/jobs' },
            { label: 'Create Account', path: '/register' },
            { label: 'Admin Portal', path: '/admin/login' },
          ].map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate(item.path);
              }}
              className="w-full text-left min-h-[44px] px-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between"
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </header>
  );
};

export const PublicMobileBottomBar: React.FC<{
  currentPath: string;
  navigate: (path: string) => void;
}> = ({ currentPath, navigate }) => {
  const { user } = useAuth();
  const dashPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'freelancer'
        ? '/freelancer/dashboard'
        : '/client/dashboard';

  const tabs = [
    { label: 'Home', path: '/', icon: Home },
    { label: 'Services', path: '/services', icon: Compass },
    { label: 'Talent', path: '/freelancers', icon: Users },
    { label: 'Jobs', path: '/jobs', icon: Briefcase },
    { label: user ? 'Portal' : 'Sign In', path: user ? dashPath : '/login', icon: User },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      aria-label="Mobile quick navigation"
    >
      <div className="grid grid-cols-5 h-14">
        {tabs.map((tab) => {
          const active = currentPath === tab.path;
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => navigate(tab.path)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const DashboardShell: React.FC<{
  currentPath: string;
  navigate: (path: string) => void;
  title: string;
  children: React.ReactNode;
}> = ({ currentPath, navigate, title, children }) => {
  const { user, logout, unreadNotifications, unreadMessages, refreshSession } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);

  useEffect(() => {
    if (notifOpen && user) {
      apiRequest('/notifications')
        .then((d) => setRecentNotifs((d.notifications || []).slice(0, 6)))
        .catch(() => {});
    }
  }, [notifOpen, user]);

  if (!user) return null;

  const freelancerNav: NavItem[] = [
    { label: 'Dashboard', path: '/freelancer/dashboard', icon: LayoutDashboard },
    { label: 'My Projects', path: '/projects', icon: FolderKanban },
    { label: 'Project Requests', path: '/freelancer/requests', icon: ClipboardList },
    { label: 'My Services', path: '/freelancer/services', icon: Briefcase },
    { label: 'Portfolio', path: '/freelancer/portfolio', icon: Grid },
    { label: 'Browse Jobs', path: '/jobs', icon: Compass },
    { label: 'My Proposals', path: '/freelancer/proposals', icon: Send },
    { label: 'Messages', path: '/messages', icon: MessageSquare, badge: unreadMessages },
    { label: 'Earnings', path: '/payments', icon: CreditCard },
    { label: 'Verification', path: '/freelancer/verification', icon: ShieldCheck },
    { label: 'Profile', path: '/profile', icon: User },
    { label: 'Report Issue', path: '/complaints', icon: AlertTriangle },
  ];

  const clientNav: NavItem[] = [
    { label: 'Dashboard', path: '/client/dashboard', icon: LayoutDashboard },
    { label: 'Browse Services', path: '/services', icon: Compass },
    { label: 'Post a Job', path: '/client/post-job', icon: PlusCircle },
    { label: 'My Jobs & Proposals', path: '/client/jobs', icon: Briefcase },
    { label: 'Service Requests', path: '/client/requests', icon: ClipboardList },
    { label: 'My Projects', path: '/projects', icon: FolderKanban },
    { label: 'Messages', path: '/messages', icon: MessageSquare, badge: unreadMessages },
    { label: 'Payments', path: '/payments', icon: CreditCard },
    { label: 'Edit Profile', path: '/profile', icon: User },
    { label: 'Report Issue', path: '/complaints', icon: AlertTriangle },
  ];

  const adminNav: NavItem[] = [
    { label: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Student Verifications', path: '/admin/verifications', icon: FileCheck2 },
    { label: 'Users', path: '/admin/users', icon: Users },
    { label: 'Services', path: '/admin/services', icon: Briefcase },
    { label: 'Categories', path: '/admin/categories', icon: Grid },
    { label: 'Job Postings', path: '/admin/jobs', icon: ClipboardList },
    { label: 'Projects', path: '/admin/projects', icon: FolderKanban },
    { label: 'Payments', path: '/admin/payments', icon: CreditCard },
    { label: 'Reviews', path: '/admin/reviews', icon: Star },
    { label: 'Complaints', path: '/admin/complaints', icon: AlertTriangle },
  ];

  const navItems = user.role === 'admin' ? adminNav : user.role === 'freelancer' ? freelancerNav : clientNav;

  const mobileTabs: NavItem[] =
    user.role === 'admin'
      ? [
          { label: 'Overview', path: '/admin/dashboard', icon: LayoutDashboard },
          { label: 'Verify', path: '/admin/verifications', icon: FileCheck2 },
          { label: 'Users', path: '/admin/users', icon: Users },
          { label: 'Projects', path: '/admin/projects', icon: FolderKanban },
          { label: 'Reports', path: '/admin/complaints', icon: AlertTriangle },
        ]
      : user.role === 'freelancer'
        ? [
            { label: 'Home', path: '/freelancer/dashboard', icon: LayoutDashboard },
            { label: 'Projects', path: '/projects', icon: FolderKanban },
            { label: 'Requests', path: '/freelancer/requests', icon: ClipboardList },
            { label: 'Messages', path: '/messages', icon: MessageSquare, badge: unreadMessages },
            { label: 'Services', path: '/freelancer/services', icon: Briefcase },
          ]
        : [
            { label: 'Home', path: '/client/dashboard', icon: LayoutDashboard },
            { label: 'Services', path: '/services', icon: Compass },
            { label: 'Projects', path: '/projects', icon: FolderKanban },
            { label: 'Messages', path: '/messages', icon: MessageSquare, badge: unreadMessages },
            { label: 'Jobs', path: '/client/jobs', icon: Briefcase },
          ];

  const handleMarkRead = async (n: any) => {
    await apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => {});
    setNotifOpen(false);
    refreshSession();
    navigate(n.linkPath || '/notifications');
  };

  const renderSidebarLinks = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 md:h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            navigate('/');
          }}
          className="text-base font-display font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          Campus Freelance
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = currentPath === item.path || (item.path !== '/' && currentPath.startsWith(`${item.path}/`));
          const Icon = item.icon;
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                navigate(item.path);
              }}
              className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between transition-colors ${
                active
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge && item.badge > 0 ? (
                <span className="font-mono-num text-xs font-semibold text-blue-700 ml-2">{item.badge}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-200 shrink-0">
        <button
          type="button"
          onClick={async () => {
            setSidebarOpen(false);
            await logout();
            navigate('/');
          }}
          className="w-full min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 flex items-center gap-3 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:block w-[248px] bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full z-10 shadow-xl">
            {renderSidebarLinks()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-display font-semibold text-slate-900 truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setNotifOpen((v) => !v);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 relative"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-700 text-white text-[10px] font-mono-num font-semibold flex items-center justify-center">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-display font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {recentNotifs.length === 0 ? (
                      <p className="p-4 text-sm text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      recentNotifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleMarkRead(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.isRead ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <p className="text-sm font-medium text-slate-900">{n.title}</p>
                          <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen((v) => !v);
                }}
                className="min-h-[44px] pl-1.5 pr-2.5 py-1 rounded-lg hover:bg-slate-100 flex items-center gap-2.5 transition-colors"
              >
                <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold text-slate-900 leading-tight max-w-[140px] truncate">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 capitalize leading-tight">{user.role}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg z-40 py-1.5">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-sm font-semibold text-slate-900 truncate">{user.fullName}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/');
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  >
                    <Home className="w-4 h-4 text-slate-400" />
                    <span>Marketplace Home</span>
                  </button>
                  {user.role !== 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Profile Settings</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/notifications');
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-400" />
                    <span>Notifications</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await logout();
                      navigate('/');
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-700 hover:bg-red-50 flex items-center gap-2.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Natural Thumb Zone) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="Portal mobile navigation"
      >
        <div className="grid grid-cols-5 h-14">
          {mobileTabs.map((tab) => {
            const active = currentPath === tab.path;
            const Icon = tab.icon;
            return (
              <button
                key={tab.path}
                type="button"
                onClick={() => navigate(tab.path)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium relative ${
                  active ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-1">{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1 right-3 min-w-[14px] h-3.5 px-1 rounded-full bg-blue-700 text-white text-[9px] font-mono-num flex items-center justify-center">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
