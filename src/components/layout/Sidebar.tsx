import React from 'react';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  BookOpen,
  Timer,
  BarChart3,
  User,
  LogOut,
  Moon,
  Sun,
  Laptop,
  GraduationCap,
  Briefcase,
  Users,
  Layers,
  FolderTree,
  Settings,
  Award,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { ActivePage, UserRole } from '../../types';
import { SchoolLogo } from '../common/SchoolLogo';
import { SCHOOL_NAME } from '../../utils/authUtils';

export const Sidebar: React.FC = () => {
  const {
    currentUser,
    activePage,
    setActivePage,
    studentPendingTasksCount,
    logout,
    themeMode,
    setThemeMode,
  } = useSchoolHub();

  // Role-based Nav Items
  const getNavItems = () => {
    if (currentUser.role === 'admin') {
      return [
        { id: 'dashboard' as ActivePage, label: 'Dashboard Admin', icon: LayoutDashboard },
        { id: 'kelola-siswa' as ActivePage, label: 'Kelola Siswa', icon: GraduationCap },
        { id: 'kelola-guru' as ActivePage, label: 'Kelola Guru', icon: Briefcase },
        { id: 'kelola-akun' as ActivePage, label: 'Kelola Akun', icon: Users },
        { id: 'kelola-tugas' as ActivePage, label: 'Kelola Tugas & PR', icon: CheckSquare },
        { id: 'jadwal' as ActivePage, label: 'Jadwal Pelajaran', icon: Calendar },
        { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Siswa', icon: Award },
        { id: 'kelola-mapel' as ActivePage, label: 'Mata Pelajaran', icon: Layers },
        { id: 'kelola-kategori' as ActivePage, label: 'Kategori Catatan', icon: FolderTree },
        { id: 'catatan' as ActivePage, label: 'Catatan Belajar', icon: BookOpen },
        { id: 'profile' as ActivePage, label: 'Profil Admin', icon: User },
        { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings },
      ];
    }

    if (currentUser.role === 'guru') {
      return [
        { id: 'dashboard' as ActivePage, label: 'Dashboard Guru', icon: LayoutDashboard },
        { id: 'tugas' as ActivePage, label: 'Manajemen Tugas', icon: CheckSquare },
        { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Kelas', icon: Award },
        { id: 'data-siswa' as ActivePage, label: 'Data Siswa', icon: Users },
        { id: 'jadwal' as ActivePage, label: 'Jadwal Mengajar', icon: Calendar },
        { id: 'catatan' as ActivePage, label: 'Catatan Pelajaran', icon: BookOpen },
        { id: 'profile' as ActivePage, label: 'Profil Guru', icon: User },
        { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings },
      ];
    }

    // Default SISWA
    return [
      { id: 'dashboard' as ActivePage, label: 'Dashboard', icon: LayoutDashboard },
      { id: 'jadwal' as ActivePage, label: 'Jadwal Mengajar', icon: Calendar },
      { id: 'tugas' as ActivePage, label: 'Tugas & PR Saya', icon: CheckSquare, badge: studentPendingTasksCount },
      { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Saya', icon: Award },
      { id: 'catatan' as ActivePage, label: 'Catatan Belajar', icon: BookOpen },
      { id: 'pomodoro' as ActivePage, label: 'Pomodoro Timer', icon: Timer },
      { id: 'progress' as ActivePage, label: 'Statistik Belajar', icon: BarChart3 },
      { id: 'profile' as ActivePage, label: 'Profil Siswa', icon: User },
      { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings },
    ];
  };

  const navItems = getNavItems();

  const getRoleBadgeStyle = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return 'bg-[#F7E5ED] text-[#970747] dark:bg-[#351C29] dark:text-[#E2568D] border-[#E9D8E0] dark:border-[#442E3B]';
      case 'guru':
        return 'bg-[#F7E5ED]/80 text-[#970747] dark:bg-[#351C29] dark:text-[#E2568D] border-[#E9D8E0] dark:border-[#442E3B]';
      default:
        return 'bg-[#F7E5ED]/60 text-[#7D063B] dark:bg-[#2F1925] dark:text-[#E2568D] border-[#E9D8E0] dark:border-[#442E3B]';
    }
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-white dark:bg-[#181115] border-r border-[#E9D8E0] dark:border-[#442E3B] h-screen sticky top-0 shrink-0 transition-colors z-30">
      {/* Brand Header */}
      <div className="p-6 pb-4 flex items-center justify-between border-b border-[#E9D8E0]/70 dark:border-[#442E3B]">
        <div
          onClick={() => setActivePage('dashboard')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <SchoolLogo size="md" />
          <div>
            <h1 className="text-lg font-black tracking-tight text-[#29212A] dark:text-[#FCF6F9]">
              School<span className="text-[#970747] dark:text-[#E2568D]">Hub</span>
            </h1>
            <p className="text-[10px] font-bold text-[#756A73] dark:text-[#C5B4BF] leading-tight">
              {SCHOOL_NAME}
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border ${getRoleBadgeStyle(
                  currentUser.role
                )}`}
              >
                {currentUser.role}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation List */}
      <div className="p-4 space-y-1.5 flex-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold text-[#756A73] dark:text-[#C5B4BF] uppercase tracking-wider">
          Navigasi {currentUser.role.toUpperCase()}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#FCF6F9] font-bold shadow-xs border border-[#E9D8E0] dark:border-[#442E3B]'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#251A20]'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 ${
                    isActive
                      ? 'text-[#970747] dark:text-[#E2568D]'
                      : 'text-[#756A73] dark:text-[#A4939E]'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    isActive
                      ? 'bg-[#970747] text-white'
                      : 'bg-[#970747] text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* User Info & Footer Settings */}
      <div className="p-4 border-t border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#181115] space-y-3">
        {/* Theme mode controls */}
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-1.5 text-xs text-[#756A73] dark:text-[#C5B4BF] font-medium">
            <button
              onClick={() => setThemeMode('light')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                themeMode === 'light'
                  ? 'bg-[#F7E5ED] text-[#970747] font-bold shadow-2xs'
                  : 'hover:bg-[#F7E5ED]/60 dark:hover:bg-[#281B22]'
              }`}
              title="Light Mode (Merah Muda & Putih)"
            >
              <Sun className="w-3.5 h-3.5 text-[#970747]" />
            </button>
            <button
              onClick={() => setThemeMode('dark')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                themeMode === 'dark'
                  ? 'bg-[#321C28] text-[#E2568D] font-bold shadow-2xs'
                  : 'hover:bg-[#F7E5ED]/60 dark:hover:bg-[#281B22]'
              }`}
              title="Dark Mode (Wine & Rose)"
            >
              <Moon className="w-3.5 h-3.5 text-[#E2568D]" />
            </button>
            <button
              onClick={() => setThemeMode('system')}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                themeMode === 'system'
                  ? 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D] font-bold shadow-2xs'
                  : 'hover:bg-[#F7E5ED]/60 dark:hover:bg-[#281B22]'
              }`}
              title="System Auto Mode"
            >
              <Laptop className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={logout}
            className="text-[#756A73] hover:text-[#C43D52] dark:hover:text-[#D45468] p-1.5 rounded-lg transition-colors cursor-pointer"
            title="Keluar Akun"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* Current user card */}
        <div
          onClick={() => setActivePage('profile')}
          className="flex items-center gap-3 p-2 rounded-2xl bg-[#FFFFFF] dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] cursor-pointer hover:border-[#970747] transition-colors shadow-2xs"
        >
          <img
            src={currentUser.customAvatar || currentUser.avatar}
            alt={currentUser.name}
            className="w-9 h-9 rounded-xl object-cover ring-2 ring-[#970747]/30"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] truncate">
              {currentUser.name}
            </p>
            <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] truncate">
              @{currentUser.username} &bull; {currentUser.role.toUpperCase()}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
