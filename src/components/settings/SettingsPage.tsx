import React from 'react';
import {
  Sun,
  Moon,
  Laptop,
  Check,
  Palette,
  Info,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { ThemeMode } from '../../types';

export const SettingsPage: React.FC = () => {
  const { themeMode, setThemeMode, isDarkEffective, showToast } = useSchoolHub();

  const handleSelectTheme = (mode: ThemeMode) => {
    setThemeMode(mode);
    const label = mode === 'light' ? 'Light Mode (Merah Muda & Putih)' : mode === 'dark' ? 'Dark Mode (Wine & Rose)' : 'System Default';
    showToast(`Tema berhasil diubah ke ${label}`, 'success', 'Pengaturan Tampilan');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* Header Page */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-[#970747] text-white shadow-xs">
            <Palette className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
              Pengaturan Tampilan & Tema
            </h2>
            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] mt-0.5">
              Sesuaikan tema warna SchoolHub SMKN 46 Jakarta (Light, Dark, atau System) dengan kombinasi Merah Muda Tua (#970747) dan Putih (#FFFFFF).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <span className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] text-xs font-bold flex items-center gap-2 shadow-2xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#39845A] animate-pulse" />
            Aktif: {isDarkEffective ? 'Gelap (Dark Wine)' : 'Terang (Light Rose)'}
          </span>
        </div>
      </div>

      {/* Main Theme Selection Section */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-xs space-y-6">
        <div>
          <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#970747] dark:text-[#E2568D]" />
            Pilih Mode Tampilan
          </h3>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] mt-1">
            Perubahan tema diterapkan secara instan ke seluruh antarmuka dan otomatis tersimpan di penyimpanan browser.
          </p>
        </div>

        {/* 3 Theme Options Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Light Mode Card */}
          <div
            onClick={() => handleSelectTheme('light')}
            className={`group relative p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
              themeMode === 'light'
                ? 'bg-white border-[#970747] ring-4 ring-[#970747]/15 shadow-md'
                : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]/60 hover:bg-[#F7E5ED]/30'
            }`}
          >
            {themeMode === 'light' && (
              <span className="absolute top-3.5 right-3.5 w-6 h-6 rounded-full bg-[#970747] text-white flex items-center justify-center shadow-xs">
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
            )}

            <div>
              {/* Mini Preview Mockup */}
              <div className="rounded-xl p-3 bg-white border border-[#E9D8E0] mb-4 space-y-2 pointer-events-none shadow-2xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#E9D8E0]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#970747]" />
                    <div className="w-12 h-2 rounded-full bg-[#29212A]/20" />
                  </div>
                  <div className="w-4 h-4 rounded-md bg-[#970747]" />
                </div>
                <div className="flex gap-2">
                  <div className="w-1/3 p-1.5 rounded-lg bg-[#F7E5ED] border border-[#E9D8E0] space-y-1">
                    <div className="w-6 h-1.5 rounded-full bg-[#970747]" />
                    <div className="w-8 h-2 rounded-full bg-[#29212A]" />
                  </div>
                  <div className="w-2/3 p-1.5 rounded-lg bg-white border border-[#E9D8E0] space-y-1">
                    <div className="w-10 h-1.5 rounded-full bg-[#756A73]" />
                    <div className="w-full h-1.5 rounded-full bg-[#F7E5ED]" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-1.5">
                <div className="p-2 rounded-xl bg-[#F7E5ED] text-[#970747]">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">Light Mode</h4>
                  <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Merah Muda Tua & Putih</p>
                </div>
              </div>

              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed mt-2">
                Palet elegan dan bersih dengan latar belakang putih (#FFFFFF) dan identitas merah muda tua (#970747).
              </p>
            </div>

            <div className="pt-4 mt-2 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <span
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  themeMode === 'light'
                    ? 'bg-[#970747] text-white shadow-xs'
                    : 'bg-[#F7E5ED] text-[#970747] hover:bg-[#970747] hover:text-white dark:bg-[#321C28] dark:text-[#FCF6F9]'
                }`}
              >
                {themeMode === 'light' ? 'Tema Aktif' : 'Pilih Light Mode'}
              </span>
            </div>
          </div>

          {/* 2. Dark Mode Card */}
          <div
            onClick={() => handleSelectTheme('dark')}
            className={`group relative p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
              themeMode === 'dark'
                ? 'bg-[#251A20] border-[#E2568D] ring-4 ring-[#E2568D]/20 shadow-md'
                : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#E2568D]/60 hover:bg-[#F7E5ED]/30'
            }`}
          >
            {themeMode === 'dark' && (
              <span className="absolute top-3.5 right-3.5 w-6 h-6 rounded-full bg-[#E2568D] text-white flex items-center justify-center shadow-xs">
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
            )}

            <div>
              {/* Mini Preview Mockup */}
              <div className="rounded-xl p-3 bg-[#181115] border border-[#442E3B] mb-4 space-y-2 pointer-events-none">
                <div className="flex items-center justify-between pb-1.5 border-b border-[#442E3B]">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#E2568D]" />
                    <div className="w-12 h-2 rounded-full bg-white/30" />
                  </div>
                  <div className="w-4 h-4 rounded-md bg-[#E2568D]" />
                </div>
                <div className="flex gap-2">
                  <div className="w-1/3 p-1.5 rounded-lg bg-[#251A20] border border-[#442E3B] space-y-1">
                    <div className="w-6 h-1.5 rounded-full bg-[#E2568D]" />
                    <div className="w-8 h-2 rounded-full bg-white" />
                  </div>
                  <div className="w-2/3 p-1.5 rounded-lg bg-[#251A20] border border-[#442E3B] space-y-1">
                    <div className="w-10 h-1.5 rounded-full bg-[#C5B4BF]" />
                    <div className="w-full h-1.5 rounded-full bg-[#970747]" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-1.5">
                <div className="p-2 rounded-xl bg-[#321C28] text-[#E2568D]">
                  <Moon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">Dark Mode</h4>
                  <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Dark Wine & Rose Aksen</p>
                </div>
              </div>

              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed mt-2">
                Tema gelap bernuansa plum/wine (#181115) dengan card (#251A20) dan aksen merah muda yang nyaman di mata.
              </p>
            </div>

            <div className="pt-4 mt-2 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <span
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  themeMode === 'dark'
                    ? 'bg-[#E2568D] text-white shadow-xs'
                    : 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#FCF6F9]'
                }`}
              >
                {themeMode === 'dark' ? 'Tema Aktif' : 'Pilih Dark Mode'}
              </span>
            </div>
          </div>

          {/* 3. System Default Card */}
          <div
            onClick={() => handleSelectTheme('system')}
            className={`group relative p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
              themeMode === 'system'
                ? 'bg-white dark:bg-[#251A20] border-[#970747] ring-4 ring-[#970747]/15 shadow-md'
                : 'bg-white dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]/60 hover:bg-[#F7E5ED]/30'
            }`}
          >
            {themeMode === 'system' && (
              <span className="absolute top-3.5 right-3.5 w-6 h-6 rounded-full bg-[#970747] text-white flex items-center justify-center shadow-xs">
                <Check className="w-4 h-4 stroke-[3]" />
              </span>
            )}

            <div>
              {/* Mini Preview Mockup: Dual Split */}
              <div className="rounded-xl p-3 bg-gradient-to-r from-white to-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] mb-4 space-y-2 pointer-events-none">
                <div className="flex items-center justify-between pb-1.5 border-b border-black/10 dark:border-white/10">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#970747]" />
                    <div className="w-12 h-2 rounded-full bg-slate-400/40" />
                  </div>
                  <div className="w-4 h-4 rounded-md bg-[#970747]" />
                </div>
                <div className="flex gap-2">
                  <div className="w-1/2 p-1.5 rounded-lg bg-white/90 border border-[#E9D8E0] space-y-1">
                    <div className="w-6 h-1.5 rounded-full bg-[#970747]" />
                    <div className="w-10 h-2 rounded-full bg-[#29212A]" />
                  </div>
                  <div className="w-1/2 p-1.5 rounded-lg bg-[#251A20]/90 border border-[#442E3B] space-y-1">
                    <div className="w-6 h-1.5 rounded-full bg-[#E2568D]" />
                    <div className="w-10 h-2 rounded-full bg-white" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-1.5">
                <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D]">
                  <Laptop className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">System Default</h4>
                  <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Otomatis Ikuti OS</p>
                </div>
              </div>

              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed mt-2">
                Menyesuaikan secara otomatis dengan preferensi tema perangkat (laptop/smartphone) Anda secara real-time.
              </p>
            </div>

            <div className="pt-4 mt-2 border-t border-[#E9D8E0] dark:border-[#442E3B]">
              <span
                className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  themeMode === 'system'
                    ? 'bg-[#970747] text-white shadow-xs'
                    : 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#FCF6F9]'
                }`}
              >
                {themeMode === 'system' ? 'Tema Aktif' : 'Pilih System Default'}
              </span>
            </div>
          </div>
        </div>

        {/* Live Status Banner */}
        <div className="p-4 rounded-2xl bg-[#FDF9FB] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D]">
              <Info className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Preferensi Tersimpan:
              </span>{' '}
              <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">
                Mode {themeMode.toUpperCase()} &bull; Aktif sebagai{' '}
                {isDarkEffective ? 'Dark Mode (Wine & Rose)' : 'Light Mode (Merah Muda Tua & Putih)'}
              </span>
            </div>
          </div>

          <div className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#39845A]" />
            <span>Tersimpan di LocalStorage</span>
          </div>
        </div>
      </div>

      {/* Design Tokens & Color Palette Preview */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#970747] dark:text-[#E2568D]" />
            Pratinjau Token Palet Warna Aktif
          </h3>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] mt-0.5">
            Token CSS variables global yang digunakan oleh seluruh komponen aplikasi SchoolHub SMKN 46 Jakarta.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl bg-[#970747] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Primary</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">#970747</p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl bg-[#7D063B] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Hover</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">#7D063B</p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl bg-[#F7E5ED] shadow-xs border border-[#E9D8E0]" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Light Tint</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">#F7E5ED</p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl border border-[#E9D8E0] bg-white dark:bg-[#181115] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Background</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">
              {isDarkEffective ? '#181115' : '#FFFFFF'}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl border border-[#E9D8E0] bg-white dark:bg-[#251A20] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Card Surface</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">
              {isDarkEffective ? '#251A20' : '#FFFFFF'}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl bg-[#39845A] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Success</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">#39845A</p>
          </div>

          <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-center space-y-1.5">
            <div className="w-full h-8 rounded-xl bg-[#C43D52] shadow-xs" />
            <p className="text-[11px] font-bold text-[#29212A] dark:text-[#FCF6F9]">Error</p>
            <p className="text-[10px] font-mono text-[#756A73] dark:text-[#C5B4BF]">#C43D52</p>
          </div>
        </div>
      </div>
    </div>
  );
};
