import React, { useState } from 'react';
import {
  Search,
  Bell,
  Moon,
  Sun,
  Laptop,
  GraduationCap,
  LogOut,
  User,
  Shield,
  Briefcase,
  Settings,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { NotificationModal } from '../notification/NotificationModal';
import { UserRole } from '../../types';
import { SchoolLogo } from '../common/SchoolLogo';
import { SCHOOL_NAME } from '../../utils/authUtils';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    notifications,
    setIsSearchOpen,
    themeMode,
    setThemeMode,
    setActivePage,
    logout,
  } = useSchoolHub();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;

  const cycleTheme = () => {
    if (themeMode === 'light') setThemeMode('dark');
    else if (themeMode === 'dark') setThemeMode('system');
    else setThemeMode('light');
  };

  const getRoleIcon = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return <Shield className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />;
      case 'guru':
        return <Briefcase className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />;
      default:
        return <GraduationCap className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />;
    }
  };

  return (
    <>
      <header className="sticky top-0 z-20 w-full bg-white/95 dark:bg-[#181115]/95 backdrop-blur-md border-b border-[#E9D8E0] dark:border-[#442E3B] transition-colors">
        <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Mobile Brand & Global Search */}
          <div className="flex items-center gap-3 flex-1 max-w-lg">
            {/* Mobile Logo */}
            <div
              onClick={() => setActivePage('dashboard')}
              className="lg:hidden flex items-center gap-2 cursor-pointer shrink-0"
            >
              <SchoolLogo size="sm" />
              <div className="hidden sm:flex flex-col leading-none">
                <span className="text-sm font-extrabold text-[#29212A] dark:text-[#FCF6F9]">
                  School<span className="text-[#970747] dark:text-[#E2568D]">Hub</span>
                </span>
                <span className="text-[9px] font-bold text-[#756A73] dark:text-[#C5B4BF]">
                  {SCHOOL_NAME}
                </span>
              </div>
            </div>

            {/* Search Bar Button */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex-1 max-w-md flex items-center justify-between px-3.5 py-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED]/40 dark:hover:bg-[#321C28] border border-[#E9D8E0] dark:border-[#442E3B] transition-all text-xs cursor-pointer group shadow-2xs"
            >
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4 text-[#970747] dark:text-[#E2568D] group-hover:scale-110 transition-transform" />
                <span className="hidden sm:inline">Cari tugas, catatan, kurikulum, akun...</span>
                <span className="sm:hidden">Cari di SchoolHub...</span>
              </div>
              <kbd className="hidden md:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-mono font-bold bg-[#F7E5ED]/50 dark:bg-[#321C28] text-[#756A73] dark:text-[#C5B4BF] rounded-lg shadow-2xs border border-[#E9D8E0] dark:border-[#442E3B]">
                Ctrl K
              </kbd>
            </button>
          </div>

          {/* Right Header Action Items */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme switcher */}
            <button
              onClick={cycleTheme}
              className="p-2 rounded-2xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/60 dark:hover:bg-[#251A20] transition-colors cursor-pointer"
              title={`Tema saat ini: ${themeMode.toUpperCase()} (Klik untuk ganti)`}
            >
              {themeMode === 'light' ? (
                <Sun className="w-5 h-5 text-[#970747]" />
              ) : themeMode === 'dark' ? (
                <Moon className="w-5 h-5 text-[#E2568D]" />
              ) : (
                <Laptop className="w-5 h-5 text-[#756A73]" />
              )}
            </button>

            {/* Notification Bell */}
            <button
              onClick={() => setIsNotifOpen(true)}
              className="relative p-2 rounded-2xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]/60 dark:hover:bg-[#251A20] transition-colors cursor-pointer"
              title="Notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#C43D52] text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* Profile Avatar & dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-2xl hover:bg-[#F7E5ED]/50 dark:hover:bg-[#251A20] transition-colors border border-[#E9D8E0] dark:border-[#442E3B] cursor-pointer"
              >
                <img
                  src={currentUser.customAvatar || currentUser.avatar}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-xl object-cover ring-2 ring-[#970747]/20"
                />
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] leading-tight">
                    {currentUser.name.split(' ')[0]}
                  </span>
                  <span className="text-[9px] font-extrabold uppercase text-[#756A73] dark:text-[#C5B4BF]">
                    {currentUser.role}
                  </span>
                </div>
              </button>

              {/* Profile dropdown menu */}
              {isProfileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#251A20] rounded-2xl shadow-xl border border-[#E9D8E0] dark:border-[#442E3B] p-2 z-40 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                    <div className="p-2.5 border-b border-[#E9D8E0] dark:border-[#442E3B]">
                      <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] truncate">
                        {currentUser.name}
                      </p>
                      <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] truncate">{currentUser.email}</p>
                      <div className="flex items-center gap-1 mt-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] w-fit">
                        {getRoleIcon(currentUser.role)}
                        <span className="uppercase">{currentUser.role}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setActivePage('profile');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#29212A] dark:text-[#FCF6F9] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] rounded-xl transition-colors cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#756A73]" />
                      <span>Profil Saya</span>
                    </button>

                    <button
                      onClick={() => {
                        setActivePage('settings');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#29212A] dark:text-[#FCF6F9] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#321C28] rounded-xl transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[#756A73]" />
                      <span>Pengaturan & Tema</span>
                    </button>

                    <div className="pt-1 border-t border-[#E9D8E0] dark:border-[#442E3B]">
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-[#C43D52] hover:bg-[#C43D52]/10 rounded-xl transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Keluar Akun</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Notifications modal */}
      <NotificationModal isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />
    </>
  );
};
