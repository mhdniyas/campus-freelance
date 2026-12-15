import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardShell, PublicHeader, PublicMobileBottomBar } from './components/Layout';
import { ToastContainer } from './components/UI';
import { LandingPage } from './pages/LandingPage';
import {
  BrowseFreelancersPage,
  BrowseJobsPage,
  BrowseServicesPage,
  FreelancerPublicProfilePage,
  ServiceDetailPage,
} from './pages/MarketplacePages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import {
  FreelancerDashboardPage,
  FreelancerPortfolioPage,
  FreelancerProposalsPage,
  FreelancerRequestsPage,
  FreelancerServicesPage,
  FreelancerVerificationPage,
} from './pages/FreelancerPages';
import {
  ClientDashboardPage,
  ClientJobsPage,
  ClientPostJobPage,
  ClientRequestsPage,
} from './pages/ClientPages';
import {
  ComplaintsPage,
  MessagesPage,
  NotificationsPage,
  PaymentsPage,
  ProfileSettingsPage,
  ProjectsListPage,
  ProjectWorkspacePage,
} from './pages/WorkspaceAndSharedPages';
import {
  AdminCategoriesPage,
  AdminComplaintsPage,
  AdminDashboardPage,
  AdminJobsPage,
  AdminProjectsPage,
  AdminReviewsPage,
  AdminServicesPage,
  AdminUsersPage,
  AdminVerificationsPage,
} from './pages/AdminPages';

function parseRoute(fullPath: string) {
  const [pathname, search = ''] = fullPath.split('?');
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  const query = new URLSearchParams(search);
  return { pathname: cleanPath, query };
}

const AppRouter: React.FC = () => {
  const { user, toasts, dismissToast } = useAuth();
  const [locationStr, setLocationStr] = useState(
    () => window.location.pathname + window.location.search
  );

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setLocationStr(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setLocationStr(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const { pathname, query } = parseRoute(locationStr);

  // Public wrapper helper
  const wrapPublic = (content: React.ReactNode) => (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col">
      <PublicHeader currentPath={pathname} navigate={navigate} />
      <main className="flex-1">{content}</main>
      <PublicMobileBottomBar currentPath={pathname} navigate={navigate} />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );

  // Protected portal wrapper helper
  const wrapPortal = (
    title: string,
    allowedRoles: Array<'freelancer' | 'client' | 'admin'>,
    content: React.ReactNode
  ) => {
    if (!user) {
      return wrapPublic(
        <LoginPage
          adminOnly={allowedRoles.length === 1 && allowedRoles[0] === 'admin'}
          navigate={navigate}
        />
      );
    }
    if (!allowedRoles.includes(user.role)) {
      const home =
        user.role === 'admin'
          ? '/admin/dashboard'
          : user.role === 'freelancer'
            ? '/freelancer/dashboard'
            : '/client/dashboard';
      return wrapPublic(
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <div className="bg-white border border-slate-200 rounded-xl p-8">
            <h1 className="text-xl font-display font-bold text-slate-900 mb-2">Access Restricted</h1>
            <p className="text-sm text-slate-600 mb-5">
              Your current account role ({user.role}) does not have access to this section.
            </p>
            <button
              type="button"
              onClick={() => navigate(home)}
              className="min-h-[44px] px-5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium rounded-lg"
            >
              Go to My Dashboard
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <DashboardShell currentPath={pathname} navigate={navigate} title={title}>
          {content}
        </DashboardShell>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  };

  // ==================== PUBLIC ROUTES ====================
  if (pathname === '/') {
    return wrapPublic(<LandingPage navigate={navigate} />);
  }
  if (pathname === '/services') {
    return wrapPublic(
      <BrowseServicesPage
        initialQuery={query.get('q') || ''}
        initialCategoryId={query.get('categoryId') || ''}
        navigate={navigate}
      />
    );
  }
  const serviceDetailMatch = pathname.match(/^\/services\/(\d+)$/);
  if (serviceDetailMatch) {
    return wrapPublic(<ServiceDetailPage serviceId={Number(serviceDetailMatch[1])} navigate={navigate} />);
  }
  if (pathname === '/freelancers') {
    return wrapPublic(<BrowseFreelancersPage navigate={navigate} />);
  }
  const freelancerProfileMatch = pathname.match(/^\/freelancers\/(\d+)$/);
  if (freelancerProfileMatch) {
    return wrapPublic(
      <FreelancerPublicProfilePage userId={Number(freelancerProfileMatch[1])} navigate={navigate} />
    );
  }
  if (pathname === '/jobs') {
    return wrapPublic(<BrowseJobsPage navigate={navigate} />);
  }
  if (pathname === '/login') {
    return wrapPublic(<LoginPage navigate={navigate} />);
  }
  if (pathname === '/admin/login') {
    return wrapPublic(<LoginPage adminOnly navigate={navigate} />);
  }
  if (pathname === '/register') {
    return wrapPublic(<RegisterPage navigate={navigate} />);
  }

  // ==================== FREELANCER PORTAL ROUTES ====================
  if (pathname === '/freelancer/dashboard') {
    return wrapPortal('Freelancer Dashboard', ['freelancer'], <FreelancerDashboardPage navigate={navigate} />);
  }
  if (pathname === '/freelancer/verification') {
    return wrapPortal('Student Verification', ['freelancer'], <FreelancerVerificationPage />);
  }
  if (pathname === '/freelancer/services') {
    return wrapPortal('My Services', ['freelancer'], <FreelancerServicesPage navigate={navigate} />);
  }
  if (pathname === '/freelancer/portfolio') {
    return wrapPortal('Portfolio Management', ['freelancer'], <FreelancerPortfolioPage />);
  }
  if (pathname === '/freelancer/proposals') {
    return wrapPortal('My Proposals', ['freelancer'], <FreelancerProposalsPage navigate={navigate} />);
  }
  if (pathname === '/freelancer/requests') {
    return wrapPortal('Incoming Project Requests', ['freelancer'], <FreelancerRequestsPage navigate={navigate} />);
  }

  // ==================== CLIENT PORTAL ROUTES ====================
  if (pathname === '/client/dashboard') {
    return wrapPortal('Client Dashboard', ['client'], <ClientDashboardPage navigate={navigate} />);
  }
  if (pathname === '/client/post-job') {
    return wrapPortal('Post a Job', ['client'], <ClientPostJobPage navigate={navigate} />);
  }
  if (pathname === '/client/jobs') {
    return wrapPortal('My Jobs & Proposals', ['client'], <ClientJobsPage navigate={navigate} />);
  }
  if (pathname === '/client/requests') {
    return wrapPortal('Service Requests', ['client'], <ClientRequestsPage navigate={navigate} />);
  }

  // ==================== SHARED WORKSPACE ROUTES ====================
  if (pathname === '/projects') {
    return wrapPortal('My Projects', ['freelancer', 'client', 'admin'], <ProjectsListPage navigate={navigate} />);
  }
  const projectWorkspaceMatch = pathname.match(/^\/projects\/(\d+)$/);
  if (projectWorkspaceMatch) {
    return wrapPortal(
      'Project Workspace',
      ['freelancer', 'client', 'admin'],
      <ProjectWorkspacePage projectId={Number(projectWorkspaceMatch[1])} navigate={navigate} />
    );
  }
  if (pathname === '/messages') {
    return wrapPortal('Messages', ['freelancer', 'client'], <MessagesPage />);
  }
  if (pathname === '/payments') {
    return wrapPortal(
      user?.role === 'freelancer' ? 'Earnings & Payout Records' : 'Payments',
      ['freelancer', 'client', 'admin'],
      <PaymentsPage navigate={navigate} />
    );
  }
  if (pathname === '/notifications') {
    return wrapPortal('Notifications', ['freelancer', 'client', 'admin'], <NotificationsPage navigate={navigate} />);
  }
  if (pathname === '/profile') {
    return wrapPortal('Profile Management', ['freelancer', 'client'], <ProfileSettingsPage />);
  }
  if (pathname === '/complaints') {
    return wrapPortal(
      'Support & Complaints',
      ['freelancer', 'client'],
      <ComplaintsPage initialProjectId={query.get('projectId') || ''} />
    );
  }

  // ==================== ADMIN PORTAL ROUTES ====================
  if (pathname === '/admin/dashboard') {
    return wrapPortal('Administrator Dashboard', ['admin'], <AdminDashboardPage navigate={navigate} />);
  }
  if (pathname === '/admin/verifications') {
    return wrapPortal('Student Verifications', ['admin'], <AdminVerificationsPage />);
  }
  if (pathname === '/admin/users') {
    return wrapPortal('User Management', ['admin'], <AdminUsersPage />);
  }
  if (pathname === '/admin/services') {
    return wrapPortal('Service Moderation', ['admin'], <AdminServicesPage />);
  }
  if (pathname === '/admin/categories') {
    return wrapPortal('Service Categories', ['admin'], <AdminCategoriesPage />);
  }
  if (pathname === '/admin/jobs') {
    return wrapPortal('Job Moderation', ['admin'], <AdminJobsPage />);
  }
  if (pathname === '/admin/projects') {
    return wrapPortal('Project Monitoring', ['admin'], <AdminProjectsPage navigate={navigate} />);
  }
  if (pathname === '/admin/payments') {
    return wrapPortal('Platform Payment Records', ['admin'], <PaymentsPage navigate={navigate} />);
  }
  if (pathname === '/admin/reviews') {
    return wrapPortal('Review Moderation', ['admin'], <AdminReviewsPage />);
  }
  if (pathname === '/admin/complaints') {
    return wrapPortal('Complaint Management', ['admin'], <AdminComplaintsPage />);
  }

  // Fallback
  return wrapPublic(<LandingPage navigate={navigate} />);
};

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
