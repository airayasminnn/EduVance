import React, { useState, useRef } from 'react';
import {
  User,
  Mail,
  GraduationCap,
  Building2,
  Hash,
  Shield,
  Bell,
  Moon,
  Sun,
  Laptop,
  LogOut,
  Edit2,
  Upload,
  Trash2,
  CheckCircle2,
  KeyRound,
  Flame,
  Clock,
  Briefcase,
  AlertCircle,
  X,
  Settings,
  ArrowRight,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { EditProfileModal } from './EditProfileModal';
import { ThemeMode } from '../../types';

export const ProfilePage: React.FC = () => {
  const {
    currentUser,
    logout,
    themeMode,
    setThemeMode,
    uploadCustomAvatar,
    removeCustomAvatar,
    changePassword,
    requestConfirm,
    showToast,
    setActivePage,
  } = useSchoolHub();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Avatar upload preview state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewAvatarUrl, setPreviewAvatarUrl] = useState<string | null>(null);
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const [isAvatarPreviewModalOpen, setIsAvatarPreviewModalOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Format file tidak didukung. Harap pilih gambar (JPG, PNG, atau WebP).', 'error');
      return;
    }

    if (file.size > 2.5 * 1024 * 1024) {
      showToast('Ukuran foto maksimal adalah 2.5 MB.', 'error');
      return;
    }

    setSelectedAvatarFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewAvatarUrl(objectUrl);
    setIsAvatarPreviewModalOpen(true);
  };

  const handleConfirmSaveAvatar = async () => {
    if (!selectedAvatarFile) return;
    const res = await uploadCustomAvatar(selectedAvatarFile);
    if (res.success) {
      setIsAvatarPreviewModalOpen(false);
      setSelectedAvatarFile(null);
      setPreviewAvatarUrl(null);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('Kata sandi baru minimal 6 karakter.', 'error');
      return;
    }
    changePassword(oldPassword, newPassword);
    setIsPasswordModalOpen(false);
    setOldPassword('');
    setNewPassword('');
  };

  const handleLogoutClick = () => {
    requestConfirm({
      title: 'Keluar dari SchoolHub?',
      message: 'Apakah kamu yakin ingin mengakhiri sesi akun ini?',
      confirmLabel: 'Ya, Keluar Akun',
      isDestructive: true,
      onConfirm: logout,
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200 max-w-4xl mx-auto">
      {/* Hidden file input for custom avatar upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#970747] uppercase tracking-wider mb-1">
            <User className="w-4 h-4" />
            <span>Akun & Preferensi</span>
          </div>
          <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
            Profil Pengguna ({currentUser.role.toUpperCase()})
          </h2>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            Kelola data diri, foto avatar kustom dari perangkat, preferensi tema, dan keamanan
          </p>
        </div>

        <button
          onClick={() => setIsEditModalOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs flex items-center gap-2 active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
        >
          <Edit2 className="w-4 h-4" />
          <span>Edit Informasi Profil</span>
        </button>
      </div>

      {/* Main Profile Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
          {/* Avatar with Custom Upload Action */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <div className="relative group">
              <img
                src={currentUser.customAvatar || currentUser.avatar}
                alt={currentUser.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover ring-4 ring-[#970747]/30 shadow-md"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white shadow-xs transition-transform hover:scale-110 cursor-pointer"
                title="Unggah Foto Kustom dari Perangkat"
              >
                <Upload className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-bold text-[#970747] dark:text-[#970747] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>Unggah Foto</span>
              </button>

              {currentUser.customAvatar && (
                <button
                  type="button"
                  onClick={removeCustomAvatar}
                  className="text-[11px] font-bold text-[#C43D52] hover:underline flex items-center gap-1 cursor-pointer"
                  title="Hapus foto profil custom"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>

          {/* User Details */}
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="text-xl sm:text-2xl font-black text-[#29212A] dark:text-[#FCF6F9]">
                {currentUser.name}
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                  currentUser.role === 'admin'
                    ? 'bg-[#E9D8E0] text-[#29212A] border-[#E9D8E0] dark:bg-[#321C28] dark:text-[#970747]'
                    : currentUser.role === 'guru'
                    ? 'bg-[#F7E5ED]/80 text-[#970747] border-[#E9D8E0] dark:bg-[#321C28] dark:text-[#970747]'
                    : 'bg-[#F7E5ED] text-[#970747] border-[#E9D8E0] dark:bg-[#181115] dark:text-[#970747]'
                }`}
              >
                Role: {currentUser.role}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-[#756A73] dark:text-[#C5B4BF] font-medium">
              <span className="font-mono font-bold text-[#29212A] dark:text-[#FCF6F9]">
                @{currentUser.username}
              </span>
              <span>&bull;</span>
              <span>{currentUser.email}</span>
            </div>

            {/* Role specific metadata */}
            {currentUser.role === 'siswa' && (
              <p className="text-xs text-[#29212A] dark:text-[#C5B4BF] font-semibold">
                {currentUser.grade} &bull; {currentUser.major} &bull; {currentUser.school || 'SMKN 46 Jakarta'}
              </p>
            )}

            {currentUser.role === 'guru' && (
              <p className="text-xs text-[#970747] dark:text-[#970747] font-bold">
                Guru Pengajar: {currentUser.subjectTaught || 'Akademik'} &bull; {currentUser.school || 'SMKN 46 Jakarta'}
              </p>
            )}

            {currentUser.role === 'admin' && (
              <p className="text-xs text-[#970747] dark:text-[#970747] font-bold">
                {currentUser.accessLevel || 'Administrator Sekolah'} &bull; {currentUser.school || 'SMKN 46 Jakarta'}
              </p>
            )}

            {/* Badges */}
            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs">
              {currentUser.nisn && (
                <div className="px-3 py-1.5 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] font-mono text-[11px]">
                  NISN: {currentUser.nisn}
                </div>
              )}
              {currentUser.nip && (
                <div className="px-3 py-1.5 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] font-mono text-[11px]">
                  NIP: {currentUser.nip}
                </div>
              )}
              {currentUser.role === 'siswa' && (
                <>
                  <div className="px-3 py-1.5 rounded-xl bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#970747] border border-[#970747]/40 font-bold flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#C58A24]" />
                    <span>{currentUser.streakDays || 1} Hari Streak</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] font-bold flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#970747] dark:text-[#970747]" />
                    <span>{currentUser.totalStudyHours || 0} Jam Belajar</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Settings Grid: Tema, Keamanan, Keluar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Pengaturan Tampilan & Tema (Light / Dark / System) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
              <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Tampilan & Tema Aplikasi
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="text-[11px] font-bold text-[#970747] dark:text-[#970747] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3 h-3" />
              <span>Buka Menu Pengaturan</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed">
            Pilih tema antarmuka yang nyaman untuk belajar. Pengaturan ini tersimpan permanen di perangkat Anda.
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => setThemeMode('light')}
              className={`p-3 rounded-2xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                themeMode === 'light'
                  ? 'bg-[#F7E5ED] border-[#970747] text-[#29212A] shadow-xs ring-2 ring-[#970747]/30'
                  : 'bg-[#FFFFFF] dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]'
              }`}
            >
              <Sun className="w-5 h-5 text-[#970747]" />
              <span>Light Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeMode('dark')}
              className={`p-3 rounded-2xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                themeMode === 'dark'
                  ? 'bg-[#321C28] border-[#970747] text-[#970747] shadow-xs ring-2 ring-[#970747]/30'
                  : 'bg-[#FFFFFF] dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]'
              }`}
            >
              <Moon className="w-5 h-5 text-[#970747]" />
              <span>Dark Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setThemeMode('system')}
              className={`p-3 rounded-2xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                themeMode === 'system'
                  ? 'bg-[#F7E5ED] dark:bg-[#321C28] border-[#970747] text-[#29212A] dark:text-[#970747] shadow-xs ring-2 ring-[#970747]/30'
                  : 'bg-[#FFFFFF] dark:bg-[#181115] border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED]'
              }`}
            >
              <Laptop className="w-5 h-5 text-[#756A73]" />
              <span>Sistem Auto</span>
            </button>
          </div>
        </div>

        {/* 2. Keamanan & Sandi */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
            <Shield className="w-4 h-4 text-[#39845A]" />
            <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Keamanan Akun
            </h4>
          </div>

          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed">
            Lindungi akun Anda dengan memperbarui kata sandi secara rutin.
          </p>

          <button
            onClick={() => setIsPasswordModalOpen(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-[#F7E5ED] dark:bg-[#181115] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-bold text-[#29212A] dark:text-[#FCF6F9] border border-[#E9D8E0] dark:border-[#442E3B] text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
            <span>Ganti Kata Sandi</span>
          </button>
        </div>

        {/* 3. Keluar dari Sesi */}
        <div className="md:col-span-2 p-6 rounded-3xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[#C43D52] flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Akun SchoolHub</span>
            </h4>
            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
              Akhiri sesi aktif Anda pada perangkat ini.
            </p>
          </div>

          <button
            onClick={handleLogoutClick}
            className="px-5 py-2.5 rounded-xl bg-[#FDECEF] dark:bg-[#381B23] text-[#C43D52] hover:bg-[#FDECEF]/80 border border-[#C43D52]/30 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun ({currentUser.name})</span>
          </button>
        </div>
      </div>

      {/* Edit Profile Information Modal */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />

      {/* Custom Avatar Upload Confirmation / Preview Modal */}
      {isAvatarPreviewModalOpen && previewAvatarUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-sm w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4 text-center">
            <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Pratinjau Foto Profil Baru
              </h3>
              <button
                onClick={() => {
                  setIsAvatarPreviewModalOpen(false);
                  setSelectedAvatarFile(null);
                }}
                className="text-[#756A73] hover:text-[#29212A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-2 flex justify-center">
              <img
                src={previewAvatarUrl}
                alt="Pratinjau"
                className="w-32 h-32 rounded-3xl object-cover ring-4 ring-[#970747] shadow-xl"
              />
            </div>

            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
              Apakah Anda ingin menggunakan foto ini sebagai foto profil SchoolHub Anda?
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsAvatarPreviewModalOpen(false);
                  setSelectedAvatarFile(null);
                }}
                className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSaveAvatar}
                className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs"
              >
                Simpan Foto Profil
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-md w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4 transform animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#970747] dark:text-[#970747]" />
                <span>Ganti Kata Sandi</span>
              </h3>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="text-[#756A73] hover:text-[#29212A] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Kata Sandi Baru</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs cursor-pointer"
                >
                  Simpan Sandi Baru
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
