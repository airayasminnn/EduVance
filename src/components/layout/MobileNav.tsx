import React, { useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  User,
  MoreHorizontal,
  BookOpen,
  Timer,
  BarChart3,
  Settings,
  X,
  Users,
  Briefcase,
  Layers,
  FolderTree,
  Award,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { ActivePage } from '../../types';

export const MobileNav: React.FC = () => {
  const { currentUser, activePage, setActivePage, studentPendingTasksCount } = useSchoolHub();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const getMainTabs = () => {
    if (currentUser.role === 'admin') {
      return [
        { id: 'dashboard' as ActivePage, label: 'Beranda', icon: LayoutDashboard },
        { id: 'kelola-siswa' as ActivePage, label: 'Siswa', icon: Users },
        { id: 'kelola-guru' as ActivePage, label: 'Guru', icon: Briefcase },
        { id: 'kelola-tugas' as ActivePage, label: 'Tugas', icon: CheckSquare },
        { id: 'profile' as ActivePage, label: 'Profil', icon: User },
      ];
    }

    if (currentUser.role === 'guru') {
      return [
        { id: 'dashboard' as ActivePage, label: 'Beranda', icon: LayoutDashboard },
        { id: 'tugas' as ActivePage, label: 'Tugas', icon: CheckSquare },
        { id: 'data-siswa' as ActivePage, label: 'Siswa', icon: Users },
        { id: 'jadwal' as ActivePage, label: 'Jadwal', icon: Calendar },
        { id: 'profile' as ActivePage, label: 'Profil', icon: User },
      ];
    }

    // Default SISWA
    return [
      { id: 'dashboard' as ActivePage, label: 'Beranda', icon: LayoutDashboard },
      { id: 'jadwal' as ActivePage, label: 'Jadwal', icon: Calendar },
      { id: 'tugas' as ActivePage, label: 'Tugas', icon: CheckSquare, badge: studentPendingTasksCount },
      { id: 'catatan' as ActivePage, label: 'Catatan', icon: BookOpen },
      { id: 'profile' as ActivePage, label: 'Profil', icon: User },
    ];
  };

  const mainTabs = getMainTabs();

  const getMoreTabs = () => {
    if (currentUser.role === 'admin') {
      return [
        { id: 'jadwal' as ActivePage, label: 'Jadwal Pelajaran', icon: Calendar, desc: 'Kelola jadwal sekolah Senin–Jumat' },
        { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Siswa', icon: Award, desc: 'Rekap & analisis nilai akademik' },
        { id: 'kelola-akun' as ActivePage, label: 'Kelola Akun', icon: Users, desc: 'Kelola seluruh akun sekolah' },
        { id: 'kelola-mapel' as ActivePage, label: 'Mata Pelajaran', icon: Layers, desc: 'Daftar kurikulum pelajaran' },
        { id: 'kelola-kategori' as ActivePage, label: 'Kategori Catatan', icon: FolderTree, desc: 'Kelola kategori catatan' },
        { id: 'catatan' as ActivePage, label: 'Catatan Belajar', icon: BookOpen, desc: 'Daftar catatan sekolah' },
        { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings, desc: 'Pilihan tema Light, Dark & Sistem' },
      ];
    }

    if (currentUser.role === 'guru') {
      return [
        { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Kelas', icon: Award, desc: 'Input & rekap nilai kelas pengampu' },
        { id: 'catatan' as ActivePage, label: 'Catatan Pelajaran', icon: BookOpen, desc: 'Digital notebook & ringkasan' },
        { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings, desc: 'Pilihan tema Light, Dark & Sistem' },
      ];
    }

    return [
      { id: 'rekap-nilai' as ActivePage, label: 'Rekap Nilai Saya', icon: Award, desc: 'Transkrip & evaluasi belajar' },
      { id: 'catatan' as ActivePage, label: 'Catatan Belajar', icon: BookOpen, desc: 'Digital notebook & ringkasan materi' },
      { id: 'pomodoro' as ActivePage, label: 'Pomodoro Timer', icon: Timer, desc: 'Fokus belajar 25 menit' },
      { id: 'progress' as ActivePage, label: 'Statistik Belajar', icon: BarChart3, desc: 'Grafik progres & streak realtime' },
      { id: 'settings' as ActivePage, label: 'Pengaturan & Tema', icon: Settings, desc: 'Pilihan tema Light, Dark & Sistem' },
    ];
  };

  const moreTabs = getMoreTabs();

  return (
    <>
      {/* "More" Drawer for other pages on mobile */}
      {isMoreMenuOpen && (
        <div className="fixed inset-0 z-40 bg-[#29212A]/50 backdrop-blur-xs flex items-end justify-center lg:hidden animate-in fade-in duration-150">
          <div className="w-full bg-white dark:bg-[#251A20] rounded-t-3xl p-5 border-t border-[#E9D8E0] dark:border-[#442E3B] shadow-2xl space-y-4 max-h-[75vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <span className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Menu Lengkap ({currentUser.role.toUpperCase()})
              </span>
              <button
                onClick={() => setIsMoreMenuOpen(false)}
                className="p-1 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {moreTabs.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActivePage(item.id);
                      setIsMoreMenuOpen(false);
                    }}
                    className={`p-3 rounded-2xl flex items-center gap-3 text-left border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#F7E5ED] dark:bg-[#321C28] border-[#970747] text-[#970747] dark:text-[#FCF6F9] font-bold shadow-xs'
                        : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] hover:bg-[#F7E5ED]/50'
                    }`}
                  >
                    <div className="p-2 rounded-xl bg-[#F7E5ED]/60 dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs">
                      <Icon className="w-5 h-5 text-[#970747] dark:text-[#E2568D]" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">{item.label}</p>
                      <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#181115]/95 backdrop-blur-md border-t border-[#E9D8E0] dark:border-[#442E3B] px-2 py-1.5 transition-colors">
        <div className="flex items-center justify-around">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePage === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActivePage(tab.id)}
                className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-2xl transition-all cursor-pointer ${
                  isActive
                    ? 'text-[#970747] dark:text-[#E2568D] font-bold scale-105'
                    : 'text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1 -right-2 w-3.5 h-3.5 rounded-full bg-[#C43D52] text-white text-[8px] font-black flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-tight">{tab.label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#970747] dark:bg-[#E2568D] mt-0.5" />
                )}
              </button>
            );
          })}

          {/* More button */}
          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] leading-tight">Lainnya</span>
          </button>
        </div>
      </nav>
    </>
  );
};
