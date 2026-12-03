import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Mail,
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  BookOpen,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Info,
  ArrowLeft,
  KeyRound,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import {
  SCHOOL_NAME,
  SCHOOL_DOMAIN,
  validateSchoolEmail,
  validateUsernameForRole,
  requestPasswordResetApi,
  verifyResetTokenApi,
  submitNewPasswordApi,
  ForgotPasswordResponse,
} from '../../utils/authUtils';
import { SchoolLogo } from '../common/SchoolLogo';

type AuthMode = 'login' | 'register_guru' | 'register_siswa' | 'forgot_password' | 'reset_password';

export const AuthPage: React.FC = () => {
  const { login, registerUser, resetPasswordByEmail, showToast } = useSchoolHub();
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  // Shared state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Guru/Siswa Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Guru registration form state
  const [guruName, setGuruName] = useState('');
  const [guruUsername, setGuruUsername] = useState('');
  const [guruEmail, setGuruEmail] = useState('');
  const [guruPassword, setGuruPassword] = useState('');
  const [guruConfirmPassword, setGuruConfirmPassword] = useState('');
  const [guruSubject, setGuruSubject] = useState('Pemrograman Web');

  // Siswa registration form state
  const [siswaName, setSiswaName] = useState('');
  const [siswaUsername, setSiswaUsername] = useState('');
  const [siswaEmail, setSiswaEmail] = useState('');
  const [siswaPassword, setSiswaPassword] = useState('');
  const [siswaConfirmPassword, setSiswaConfirmPassword] = useState('');
  const [siswaGrade, setSiswaGrade] = useState('XII RPL 1');
  const [siswaMajor, setSiswaMajor] = useState('Rekayasa Perangkat Lunak');

  // Password Recovery state
  const [forgotEmail, setForgotEmail] = useState('');
  const [isSubmittingForgot, setIsSubmittingForgot] = useState(false);
  const [forgotResult, setForgotResult] = useState<ForgotPasswordResponse | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Reset Password with Token state
  const [resetToken, setResetToken] = useState('');
  const [resetTargetEmail, setResetTargetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  // Check for reset_token query parameter in URL on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    if (token) {
      setResetToken(token);
      setAuthMode('reset_password');
      // Validate token with backend
      verifyResetTokenApi(token).then((res) => {
        if (res.valid && res.email) {
          setResetTargetEmail(res.email);
        } else if (!res.valid) {
          setErrorMsg(res.message || 'Token reset tidak valid atau sudah kadaluarsa.');
        }
      });
    }
  }, []);

  const handleModeChange = (newMode: AuthMode) => {
    setAuthMode(newMode);
    setErrorMsg('');
    setSuccessMsg('');
    setForgotResult(null);
  };

  // Guru & Siswa Login handler
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginIdentifier.trim() || !loginPassword) {
      setErrorMsg('Mohon isi email sekolah / username dan kata sandi Anda.');
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const result = await login(loginIdentifier.trim(), loginPassword, rememberMe);
      if (!result.success) {
        if (result.reason === 'not_found') {
          setErrorMsg(result.message || 'Akun belum terdaftar. Guru dan Siswa wajib registrasi terlebih dahulu sebelum dapat login.');
        } else {
          setErrorMsg(result.message || 'Email sekolah / username atau kata sandi tidak valid.');
        }
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Guru Registration handler
  const handleGuruRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAuth) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (
      !guruName.trim() ||
      !guruUsername.trim() ||
      !guruEmail.trim() ||
      !guruPassword ||
      !guruConfirmPassword ||
      !guruSubject.trim()
    ) {
      setErrorMsg('Mohon lengkapi seluruh kolom formulir Guru.');
      return;
    }

    const usernameCheck = validateUsernameForRole(guruUsername, 'guru');
    if (!usernameCheck.isValid) {
      setErrorMsg(usernameCheck.error || 'Username Guru tidak valid.');
      return;
    }

    const emailCheck = validateSchoolEmail(guruEmail);
    if (!emailCheck.isValid) {
      setErrorMsg(emailCheck.error || `Email wajib menggunakan domain resmi sekolah @${SCHOOL_DOMAIN}`);
      return;
    }

    if (guruPassword.length < 6) {
      setErrorMsg('Kata sandi Guru minimal 6 karakter.');
      return;
    }

    if (guruPassword !== guruConfirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok. Harap periksa kembali.');
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const result = await registerUser({
        name: guruName.trim(),
        username: usernameCheck.cleanUsername,
        email: guruEmail.trim().toLowerCase(),
        password: guruPassword,
        confirmPassword: guruConfirmPassword,
        role: 'guru',
        subjectTaught: guruSubject.trim(),
        nip: `1985${Math.floor(10000000000000 + Math.random() * 90000000000000)}`,
      });

      if (result.success) {
        setSuccessMsg(result.message || 'Registrasi Guru berhasil! Akun resmi Anda telah aktif.');
      } else {
        setErrorMsg(result.message || 'Registrasi Guru gagal. Silakan periksa kembali data Anda.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Siswa Registration handler
  const handleSiswaRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAuth) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (
      !siswaName.trim() ||
      !siswaUsername.trim() ||
      !siswaEmail.trim() ||
      !siswaPassword ||
      !siswaConfirmPassword ||
      !siswaGrade ||
      !siswaMajor
    ) {
      setErrorMsg('Mohon lengkapi seluruh kolom formulir Siswa.');
      return;
    }

    const usernameCheck = validateUsernameForRole(siswaUsername, 'siswa');
    if (!usernameCheck.isValid) {
      setErrorMsg(usernameCheck.error || 'Username Siswa tidak valid.');
      return;
    }

    const emailCheck = validateSchoolEmail(siswaEmail);
    if (!emailCheck.isValid) {
      setErrorMsg(emailCheck.error || `Email wajib menggunakan domain resmi sekolah @${SCHOOL_DOMAIN}`);
      return;
    }

    if (siswaPassword.length < 6) {
      setErrorMsg('Kata sandi Siswa minimal 6 karakter.');
      return;
    }

    if (siswaPassword !== siswaConfirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok. Harap periksa kembali.');
      return;
    }

    setIsSubmittingAuth(true);
    try {
      const result = await registerUser({
        name: siswaName.trim(),
        username: usernameCheck.cleanUsername,
        email: siswaEmail.trim().toLowerCase(),
        password: siswaPassword,
        confirmPassword: siswaConfirmPassword,
        role: 'siswa',
        grade: siswaGrade,
        major: siswaMajor,
        nisn: `00${Math.floor(10000000 + Math.random() * 90000000)}`,
      });

      if (result.success) {
        setSuccessMsg(result.message || 'Registrasi Siswa berhasil! Akun resmi Anda telah aktif.');
      } else {
        setErrorMsg(result.message || 'Registrasi Siswa gagal. Silakan periksa kembali data Anda.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Forgot Password: Request reset link
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setForgotResult(null);

    const emailCheck = validateSchoolEmail(forgotEmail);
    if (!emailCheck.isValid) {
      setErrorMsg(emailCheck.error || `Email wajib menggunakan domain resmi sekolah @${SCHOOL_DOMAIN}`);
      return;
    }

    setIsSubmittingForgot(true);
    try {
      const res = await requestPasswordResetApi(forgotEmail);
      setIsSubmittingForgot(false);
      setForgotResult(res);
      if (res.success) {
        setSuccessMsg(res.message);
        if (res.resetToken) {
          setResetToken(res.resetToken);
          setResetTargetEmail(forgotEmail.trim().toLowerCase());
        }
      } else {
        setErrorMsg(res.message || 'Gagal mengirim permintaan reset password.');
      }
    } catch {
      setIsSubmittingForgot(false);
      setErrorMsg('Terjadi kesalahan saat memproses permintaan pemulihan kata sandi.');
    }
  };

  // Reset Password: Apply new password with token
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!resetToken.trim()) {
      setErrorMsg('Token reset wajib diisi.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Kata sandi baru minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setIsSubmittingReset(true);
    try {
      const res = await submitNewPasswordApi(resetToken.trim(), newPassword);
      setIsSubmittingReset(false);

      if (res.success) {
        // Also update local persistent accounts in context
        const targetEmail = resetTargetEmail || forgotEmail;
        if (targetEmail) {
          resetPasswordByEmail(targetEmail, newPassword);
        }

        showToast('Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru.', 'success');
        setSuccessMsg('Kata sandi Anda berhasil diperbarui! Anda dapat langsung login sekarang.');
        
        // Auto-switch to login mode with email filled in
        setTimeout(() => {
          setLoginIdentifier(targetEmail || '');
          setLoginPassword('');
          setAuthMode('login');
          setNewPassword('');
          setConfirmNewPassword('');
          setResetToken('');
        }, 1200);
      } else {
        setErrorMsg(res.message || 'Gagal mengatur ulang kata sandi.');
      }
    } catch {
      setIsSubmittingReset(false);
      setErrorMsg('Terjadi kesalahan saat menyimpan kata sandi baru.');
    }
  };

  const handleCopyLink = () => {
    if (forgotResult?.resetUrl) {
      navigator.clipboard.writeText(forgotResult.resetUrl);
      setCopiedLink(true);
      showToast('Tautan reset disalin ke clipboard!', 'info');
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#181115] flex flex-col justify-center items-center p-4 sm:p-6 transition-colors selection:bg-[#F7E5ED] selection:text-[#970747]">
      <div className="w-full max-w-lg bg-white dark:bg-[#251A20] rounded-3xl p-6 sm:p-8 shadow-xl border border-[#E9D8E0] dark:border-[#442E3B] space-y-6">
        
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
            <span>Sistem Akademik Resmi {SCHOOL_NAME} (@{SCHOOL_DOMAIN})</span>
          </p>
        </div>

        {/* 3 Choice Tabs: Login | Daftar Siswa | Daftar Guru */}
        {authMode !== 'forgot_password' && authMode !== 'reset_password' ? (
          <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#F7E5ED]/50 dark:bg-[#181115] rounded-2xl text-xs font-bold border border-[#E9D8E0] dark:border-[#442E3B]">
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                authMode === 'login'
                  ? 'bg-[#970747] text-white shadow-xs font-bold'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9]'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Login</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('register_siswa')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                authMode === 'register_siswa'
                  ? 'bg-[#970747] text-white shadow-xs font-bold'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Daftar Siswa</span>
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('register_guru')}
              className={`py-2.5 px-2 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                authMode === 'register_guru'
                  ? 'bg-[#970747] text-white shadow-xs font-bold'
                  : 'text-[#756A73] dark:text-[#C5B4BF] hover:text-[#29212A] dark:hover:text-[#FCF6F9]'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span>Daftar Guru</span>
            </button>
          </div>
        ) : (
          /* Back to Login button for recovery views */
          <div className="flex items-center justify-between pb-1 border-b border-[#E9D8E0] dark:border-[#442E3B]">
            <button
              type="button"
              onClick={() => handleModeChange('login')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#970747] dark:text-[#E2568D] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Halaman Login</span>
            </button>
            <span className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF]">
              {authMode === 'forgot_password' ? 'Lupa Password' : 'Reset Password'}
            </span>
          </div>
        )}

        {/* Error Notification */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#F8D2D9] dark:border-[#522530] text-[#C43D52] text-xs font-semibold flex items-start gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* Success Notification */}
        {successMsg && (
          <div className="p-3.5 rounded-2xl bg-[#EAF5EF] dark:bg-[#1E3326] border border-[#39845A]/30 text-[#39845A] text-xs font-semibold flex items-start gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{successMsg}</div>
          </div>
        )}

        {/* ========================================================= */}
        {/* 1. FORMULIR LOGIN GURU & SISWA */}
        {/* ========================================================= */}
        {authMode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4 text-xs">
            <div className="p-3 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#970747] dark:text-[#E2568D]" />
              <p className="text-[11px] leading-relaxed">
                Silakan masuk dengan email sekolah (<span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">@{SCHOOL_DOMAIN}</span>) atau username. Role Anda akan otomatis diverifikasi oleh sistem dan diarahkan ke Dashboard yang sesuai.
              </p>
            </div>

            {/* Email / Username */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Email Sekolah atau Username <span className="text-[#C43D52]">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={`contoh: nama@${SCHOOL_DOMAIN} atau username`}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kata Sandi <span className="text-[#C43D52]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleModeChange('forgot_password')}
                  className="text-xs font-semibold text-[#970747] dark:text-[#E2568D] hover:underline cursor-pointer"
                >
                  Lupa Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan kata sandi akun"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] dark:border-[#442E3B] cursor-pointer"
              />
              <label htmlFor="remember" className="text-xs text-[#756A73] dark:text-[#C5B4BF] select-none cursor-pointer">
                Tetap masuk di perangkat ini
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmittingAuth}
              className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer mt-2"
            >
              <span>{isSubmittingAuth ? 'Memverifikasi...' : 'Masuk ke SchoolHub'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* ========================================================= */}
        {/* 2. FORMULIR LUPA PASSWORD (PEMULIHAN VIA EMAIL) */}
        {/* ========================================================= */}
        {authMode === 'forgot_password' && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                <KeyRound className="w-4 h-4 text-[#970747] dark:text-[#E2568D]" />
                <span>Pemulihan Kata Sandi Akun</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Masukkan alamat email sekolah (<strong className="text-[#29212A] dark:text-[#FCF6F9]">@{SCHOOL_DOMAIN}</strong>) yang terdaftar. Sistem akan membuat tautan reset kata sandi yang aman dan bertoken sekali pakai dengan masa berlaku 15 menit.
              </p>
            </div>

            <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Email Sekolah Terdaftar <span className="text-[#C43D52]">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder={`nama@${SCHOOL_DOMAIN}`}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingForgot}
                className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer"
              >
                {isSubmittingForgot ? (
                  <span>Memproses Permintaan...</span>
                ) : (
                  <>
                    <span>Kirim Tautan Reset Password</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Transparent integration status if generated */}
            {forgotResult && (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 animate-in fade-in">
                <div className="flex items-start gap-2 text-[#39845A] font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Tautan Reset Password Siap Digunakan</span>
                </div>

                {!forgotResult.emailServiceConfigured && forgotResult.configGuide && (
                  <div className="p-3 rounded-xl bg-[#FCF6E9] dark:bg-[#362A19] border border-[#D99B35]/30 text-[#C58A24] text-[11px] leading-relaxed">
                    <div className="flex items-center gap-1.5 font-bold mb-1">
                      <Info className="w-3.5 h-3.5" />
                      <span>Petunjuk Integrasi Layanan Email SMTP:</span>
                    </div>
                    {forgotResult.configGuide}
                  </div>
                )}

                {forgotResult.resetUrl && (
                  <div className="space-y-2 pt-1">
                    <label className="text-[11px] font-semibold text-[#756A73] dark:text-[#C5B4BF]">
                      Tautan Reset Rahasia (Masa Berlaku {forgotResult.expiresInMinutes || 15} Menit):
                    </label>
                    <div className="flex items-center gap-1.5 p-2 bg-[#F7E5ED]/50 dark:bg-[#251A20] rounded-xl border border-[#E9D8E0] dark:border-[#442E3B] text-[11px] font-mono break-all text-[#29212A] dark:text-[#FCF6F9]">
                      <span className="flex-1 select-all">{forgotResult.resetUrl}</span>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="p-1.5 rounded-lg bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] hover:text-[#970747] shrink-0 cursor-pointer"
                        title="Salin Tautan"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-[#39845A]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTargetEmail(forgotEmail.trim().toLowerCase());
                        setAuthMode('reset_password');
                      }}
                      className="w-full mt-2 py-2.5 rounded-xl bg-white dark:bg-[#251A20] border-2 border-[#970747] text-[#970747] dark:text-[#E2568D] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Buka Form Reset Kata Sandi Sekarang</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* 3. FORMULIR RESET PASSWORD (INPUT TOKEN & KATA SANDI BARU) */}
        {/* ========================================================= */}
        {authMode === 'reset_password' && (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] space-y-1">
              <div className="flex items-center gap-2 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                <KeyRound className="w-4 h-4 text-[#970747] dark:text-[#E2568D]" />
                <span>Atur Ulang Kata Sandi Baru</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Silakan masukkan token verifikasi unik dan tentukan kata sandi baru untuk akun Anda.
              </p>
            </div>

            {/* Token */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Token Reset Rahasia <span className="text-[#C43D52]">*</span>
              </label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Masukkan atau tempel token reset"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono text-xs focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747]"
              />
            </div>

            {/* Email Target (Optional confirmation display) */}
            {resetTargetEmail && (
              <div className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] flex items-center gap-1.5 px-1">
                <span>Untuk akun:</span>
                <strong className="text-[#29212A] dark:text-[#FCF6F9]">{resetTargetEmail}</strong>
              </div>
            )}

            {/* New Password */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Kata Sandi Baru <span className="text-[#C43D52]">* (minimal 6 karakter)</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Masukkan kata sandi baru"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Konfirmasi Kata Sandi Baru <span className="text-[#C43D52]">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs"
                />
              </div>
            </div>

            {confirmNewPassword && newPassword !== confirmNewPassword && (
              <p className="text-[11px] text-[#C43D52] font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Konfirmasi kata sandi belum cocok.
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmittingReset || (Boolean(confirmNewPassword) && newPassword !== confirmNewPassword)}
              className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer mt-2"
            >
              {isSubmittingReset ? (
                <span>Menyimpan Kata Sandi...</span>
              ) : (
                <>
                  <span>Simpan Kata Sandi Baru</span>
                  <CheckCircle2 className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* ========================================================= */}
        {/* 4. FORMULIR DAFTAR GURU */}
        {/* ========================================================= */}
        {authMode === 'register_guru' && (
          <form onSubmit={handleGuruRegisterSubmit} noValidate className="space-y-3.5 text-xs">
            <div className="p-3 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] flex items-start gap-2.5">
              <Briefcase className="w-4 h-4 shrink-0 mt-0.5 text-[#970747] dark:text-[#E2568D]" />
              <p className="text-[11px] leading-relaxed">
                Pendaftaran resmi Tenaga Pendidik {SCHOOL_NAME}. Akun Anda akan otomatis memperoleh hak akses role <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">GURU</span> untuk mengelola tugas, nilai, dan pembelajaran siswa.
              </p>
            </div>

            {/* Nama Lengkap */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Nama Lengkap & Gelar Guru <span className="text-[#C43D52]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={guruName}
                  onChange={(e) => setGuruName(e.target.value)}
                  placeholder="contoh: Drs. Budi Santoso, M.Kom"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>
            </div>

            {/* Username & Mata Pelajaran */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Username Guru <span className="text-[#C43D52]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={guruUsername}
                  onChange={(e) => setGuruUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  placeholder="budisantoso"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Mata Pelajaran Diampu <span className="text-[#C43D52]">*</span>
                </label>
                <select
                  value={guruSubject}
                  onChange={(e) => setGuruSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors cursor-pointer"
                >
                  <option value="Pemrograman Web">Pemrograman Web</option>
                  <option value="Basis Data">Basis Data</option>
                  <option value="Pemrograman Berorientasi Objek">Pemrograman Berorientasi Objek</option>
                  <option value="Matematika Terapan">Matematika Terapan</option>
                  <option value="Bahasa Inggris Kejuruan">Bahasa Inggris Kejuruan</option>
                  <option value="Jaringan Komputer">Jaringan Komputer</option>
                  <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                  <option value="Fisika Terapan">Fisika Terapan</option>
                </select>
              </div>
            </div>

            {/* Email Guru (Domain wajib) */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
                <span>Email Resmi Guru (Domain Sekolah) <span className="text-[#C43D52]">*</span></span>
                <span className="text-[10px] text-[#970747] dark:text-[#E2568D] font-bold">Wajib @{SCHOOL_DOMAIN}</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={guruEmail}
                  onChange={(e) => setGuruEmail(e.target.value)}
                  placeholder={`budi@${SCHOOL_DOMAIN}`}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kata Sandi <span className="text-[#C43D52]">* (min. 6)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={guruPassword}
                    onChange={(e) => setGuruPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Konfirmasi Sandi <span className="text-[#C43D52]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={guruConfirmPassword}
                    onChange={(e) => setGuruConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {guruConfirmPassword && guruPassword !== guruConfirmPassword && (
              <p className="text-[11px] text-[#C43D52] font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Konfirmasi kata sandi belum cocok.
              </p>
            )}

            {/* Submit Guru Register */}
            <button
              type="submit"
              disabled={isSubmittingAuth}
              className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer mt-3"
            >
              <span>{isSubmittingAuth ? 'Mendaftarkan Akun...' : 'Daftar Akun Guru Terverifikasi'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* ========================================================= */}
        {/* 5. FORMULIR DAFTAR SISWA */}
        {/* ========================================================= */}
        {authMode === 'register_siswa' && (
          <form onSubmit={handleSiswaRegisterSubmit} noValidate className="space-y-3.5 text-xs">
            <div className="p-3 rounded-2xl bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#756A73] dark:text-[#C5B4BF] flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-[#970747] dark:text-[#E2568D]" />
              <p className="text-[11px] leading-relaxed">
                Pendaftaran resmi Peserta Didik {SCHOOL_NAME}. Akun Anda akan otomatis memperoleh hak akses role <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">SISWA</span> untuk melihat jadwal, mengerjakan tugas, dan mengelola catatan belajar.
              </p>
            </div>

            {/* Nama Lengkap Siswa */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Nama Lengkap Siswa <span className="text-[#C43D52]">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={siswaName}
                  onChange={(e) => setSiswaName(e.target.value)}
                  placeholder="contoh: Siti Rahmawati"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>
            </div>

            {/* Username */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Username Siswa <span className="text-[#C43D52]">*</span>
              </label>
              <input
                type="text"
                required
                value={siswaUsername}
                onChange={(e) => setSiswaUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="sitirahmawati"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
              />
            </div>

            {/* Kelas & Jurusan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kelas <span className="text-[#C43D52]">*</span>
                </label>
                <select
                  value={siswaGrade}
                  onChange={(e) => setSiswaGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors cursor-pointer"
                >
                  <option value="X RPL 1">X RPL 1</option>
                  <option value="X RPL 2">X RPL 2</option>
                  <option value="XI RPL 1">XI RPL 1</option>
                  <option value="XI RPL 2">XI RPL 2</option>
                  <option value="XII RPL 1">XII RPL 1</option>
                  <option value="XII RPL 2">XII RPL 2</option>
                  <option value="X TKJ 1">X TKJ 1</option>
                  <option value="XI TKJ 1">XI TKJ 1</option>
                  <option value="XII TKJ 1">XII TKJ 1</option>
                  <option value="X MM 1">X MM 1</option>
                  <option value="XI MM 1">XI MM 1</option>
                  <option value="XII MM 1">XII MM 1</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kompetensi Keahlian <span className="text-[#C43D52]">*</span>
                </label>
                <select
                  value={siswaMajor}
                  onChange={(e) => setSiswaMajor(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors cursor-pointer"
                >
                  <option value="Rekayasa Perangkat Lunak">Rekayasa Perangkat Lunak</option>
                  <option value="Teknik Komputer & Jaringan">Teknik Komputer & Jaringan</option>
                  <option value="Multimedia / Desain Grafis">Multimedia / Desain Grafis</option>
                  <option value="Sistem Informasi Jaringan">Sistem Informasi Jaringan</option>
                </select>
              </div>
            </div>

            {/* Email Siswa (Domain wajib) */}
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
                <span>Email Resmi Siswa (Domain Sekolah) <span className="text-[#C43D52]">*</span></span>
                <span className="text-[10px] text-[#970747] dark:text-[#E2568D] font-bold">Wajib @{SCHOOL_DOMAIN}</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={siswaEmail}
                  onChange={(e) => setSiswaEmail(e.target.value)}
                  placeholder={`siti@${SCHOOL_DOMAIN}`}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                />
              </div>
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kata Sandi <span className="text-[#C43D52]">* (min. 6)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={siswaPassword}
                    onChange={(e) => setSiswaPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Konfirmasi Sandi <span className="text-[#C43D52]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={siswaConfirmPassword}
                    onChange={(e) => setSiswaConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:ring-2 focus:ring-[#970747]/20 focus:border-[#970747] text-xs transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] p-0.5 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {siswaConfirmPassword && siswaPassword !== siswaConfirmPassword && (
              <p className="text-[11px] text-[#C43D52] font-semibold flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />
                Konfirmasi kata sandi belum cocok.
              </p>
            )}

            {/* Submit Siswa Register */}
            <button
              type="submit"
              disabled={isSubmittingAuth}
              className="w-full py-3 rounded-2xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer mt-3"
            >
              <span>{isSubmittingAuth ? 'Mendaftarkan Akun...' : 'Daftar Akun Siswa Terverifikasi'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Footer switch guidance */}
        <div className="pt-2 text-center text-xs text-[#756A73] dark:text-[#C5B4BF] border-t border-[#E9D8E0] dark:border-[#442E3B] space-y-1.5">
          {authMode === 'login' ? (
            <p>
              Belum memiliki akun?{' '}
              <button
                type="button"
                onClick={() => handleModeChange('register_siswa')}
                className="text-[#970747] dark:text-[#E2568D] font-bold hover:underline cursor-pointer"
              >
                Daftar sebagai Siswa
              </button>{' '}
              atau{' '}
              <button
                type="button"
                onClick={() => handleModeChange('register_guru')}
                className="text-[#970747] dark:text-[#E2568D] font-bold hover:underline cursor-pointer"
              >
                Daftar sebagai Guru
              </button>
            </p>
          ) : (
            <p>
              Sudah memiliki akun terdaftar?{' '}
              <button
                type="button"
                onClick={() => handleModeChange('login')}
                className="text-[#970747] dark:text-[#E2568D] font-bold hover:underline cursor-pointer"
              >
                Masuk ke Akun di sini
              </button>
            </p>
          )}
          <p className="text-[10px] text-[#756A73]/80 dark:text-[#C5B4BF]/70">
            &copy; {new Date().getFullYear()} {SCHOOL_NAME} &bull; Portal Akademik SchoolHub (@{SCHOOL_DOMAIN})
          </p>
        </div>

      </div>
    </div>
  );
};
