import React, { useState } from 'react';
import {
  ShieldCheck,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  Building2,
  ArrowLeft,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { SCHOOL_NAME, SCHOOL_DOMAIN } from '../../utils/authUtils';
import { SchoolLogo } from '../common/SchoolLogo';

interface AdminLoginPageProps {
  onLoginSuccess: () => void;
  onBackToMain: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onLoginSuccess,
  onBackToMain,
}) => {
  const { loginAdmin } = useSchoolHub();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !password) {
      setErrorMsg('Mohon masukkan username Admin dan kata sandi.');
      return;
    }

    if (cleanUsername.includes('@')) {
      setErrorMsg('Masuk menggunakan username Admin, bukan alamat email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginAdmin(cleanUsername, password);
      if (result.success) {
        onLoginSuccess();
      } else {
        setErrorMsg(result.message || 'Username Admin atau kata sandi tidak valid.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#181115] flex flex-col justify-center items-center p-4 sm:p-6 transition-colors selection:bg-[#F7E5ED] selection:text-[#970747]">
      <div className="w-full max-w-md bg-white dark:bg-[#251A20] rounded-3xl p-6 sm:p-8 shadow-xl border border-[#E9D8E0] dark:border-[#442E3B] space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <SchoolLogo size="lg" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#29212A] dark:text-[#FCF6F9]">
            School<span className="text-[#970747] dark:text-[#E2568D]">Hub</span>
          </h1>
          <p className="text-xs font-bold text-[#970747] dark:text-[#E2568D] tracking-tight">
            {SCHOOL_NAME}
          </p>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] flex items-center justify-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-[#970747] dark:text-[#E2568D]" />
            <span>Akses Administrator Terotorisasi</span>
          </p>
        </div>

        {/* Info Notice */}
        <div className="p-3 rounded-2xl bg-[#F7E5ED]/60 dark:bg-[#181115] border border-[#970747]/30 dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#970747] dark:text-[#E2568D]" />
          <p className="text-[11px] leading-relaxed">
            Halaman masuk khusus Administrator {SCHOOL_NAME}. Gunakan username dan kata sandi Admin yang telah terdaftar untuk menuju Dashboard Admin.
          </p>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#F8D2D9] dark:border-[#522530] text-[#C43D52] text-xs font-semibold flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* Admin Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Username Admin <span className="text-[#C43D52]">*</span>
            </label>
            <div className="relative">
              <ShieldCheck className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="Masukkan username Admin"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Kata Sandi <span className="text-[#C43D52]">*</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Admin"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer mt-2"
          >
            <span>{isSubmitting ? 'Memverifikasi Akses...' : 'Masuk ke Dashboard Admin'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer */}
        <div className="pt-3 text-center text-xs text-[#756A73] dark:text-[#C5B4BF] border-t border-[#E9D8E0] dark:border-[#442E3B] space-y-2">
          <button
            type="button"
            onClick={onBackToMain}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#970747] dark:text-[#E2568D] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Login Pengguna</span>
          </button>
          <p className="text-[10px] text-[#756A73]/80 dark:text-[#C5B4BF]/70">
            &copy; {new Date().getFullYear()} {SCHOOL_NAME} &bull; Portal Akademik SchoolHub (@{SCHOOL_DOMAIN})
          </p>
        </div>
      </div>
    </div>
  );
};
