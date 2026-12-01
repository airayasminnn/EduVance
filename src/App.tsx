import React, { useState, useEffect, useCallback } from 'react';
import { SchoolHubProvider, useSchoolHub } from './context/SchoolHubContext';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { ToastContainer } from './components/common/ToastContainer';
import { ConfirmDialog } from './components/common/ConfirmDialog';
import { AuthPage } from './components/auth/AuthPage';
import { AdminLoginPage } from './components/auth/AdminLoginPage';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { SchedulePage } from './components/schedule/SchedulePage';
import { TasksPage } from './components/tasks/TasksPage';
import { NotesPage } from './components/notes/NotesPage';
import { PomodoroPage } from './components/pomodoro/PomodoroPage';
import { ProgressPage } from './components/progress/ProgressPage';
import { ProfilePage } from './components/profile/ProfilePage';
import { SettingsPage } from './components/settings/SettingsPage';
import { RekapNilaiPage } from './components/grades/RekapNilaiPage';

const isAdminLoginRoute = (pathname: string): boolean => {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === '/admin/login' || clean === '/admin';
};

const AppContent: React.FC = () => {
  const { isLoggedIn, currentUser, isAdminVerified, activePage, logout } = useSchoolHub();
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigatePath = useCallback((path: string, replace = false) => {
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
    setCurrentPath(path);
  }, []);

  // Guard: If already logged in on the separate Admin login URL, normalize to main dashboard route
  useEffect(() => {
    if (isLoggedIn && isAdminLoginRoute(currentPath)) {
      navigatePath('/', true);
    }
  }, [isLoggedIn, currentPath, navigatePath]);

  // Security guard: Admin sessions must be backend-verified; prevent tampered localStorage role access
  useEffect(() => {
    if (isLoggedIn && currentUser.role === 'admin' && !isAdminVerified) {
      logout();
      navigatePath('/admin/login', true);
    }
  }, [isLoggedIn, currentUser.role, isAdminVerified, logout, navigatePath]);

  if (!isLoggedIn) {
    if (isAdminLoginRoute(currentPath)) {
      return (
        <>
          <AdminLoginPage
            onLoginSuccess={() => navigatePath('/', true)}
            onBackToMain={() => navigatePath('/')}
          />
          <ToastContainer />
        </>
      );
    }

    return (
      <>
        <AuthPage />
        <ToastContainer />
      </>
    );
  }

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'jadwal':
        return <SchedulePage />;
      case 'tugas':
      case 'manajemen-tugas':
        return <TasksPage />;
      case 'rekap-nilai':
        return <RekapNilaiPage />;
      case 'catatan':
        return <NotesPage />;
      case 'pomodoro':
        return <PomodoroPage />;
      case 'progress':
        return <ProgressPage />;
      case 'profile':
        return <ProfilePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] flex flex-col font-sans transition-colors selection:bg-[#F7E5ED] selection:text-[#970747] pb-20 lg:pb-0">
      <div className="flex-1 flex w-full">
        {/* Desktop Sidebar */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <Navbar />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {renderActivePage()}
          </main>

          <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-[#E9D8E0]/70 dark:border-[#442E3B] text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
            <span>
              &copy; {new Date().getFullYear()} <strong className="text-[#970747] dark:text-[#E2568D]">SMKN 46 Jakarta</strong> &bull; SchoolHub Academic Platform
            </span>
            <span>Email Resmi Sekolah: @smkn46jkt.sch.id</span>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav />

      {/* Global Modals & Notifications */}
      <GlobalSearchModal />
      <ConfirmDialog />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <SchoolHubProvider>
      <AppContent />
    </SchoolHubProvider>
  );
}
