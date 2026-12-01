import React, { useState, useEffect } from 'react';
import { X, User, AlertCircle } from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { SCHOOL_NAME, SCHOOL_DOMAIN, validateSchoolEmail, validateUsernameForRole } from '../../utils/authUtils';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const defaultAvatarPresets = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
  'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
];

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, updateCurrentProfile } = useSchoolHub();

  const [name, setName] = useState(currentUser.name);
  const [username, setUsername] = useState(currentUser.username);
  const [email, setEmail] = useState(currentUser.email);
  const [grade, setGrade] = useState(currentUser.grade || '');
  const [major, setMajor] = useState(currentUser.major || '');
  const [school, setSchool] = useState(currentUser.school || SCHOOL_NAME);
  const [nisn, setNisn] = useState(currentUser.nisn || '');
  const [subjectTaught, setSubjectTaught] = useState(currentUser.subjectTaught || '');
  const [avatar, setAvatar] = useState(currentUser.avatar);
  const [usernameError, setUsernameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(currentUser.name);
      setUsername(currentUser.username);
      setEmail(currentUser.email);
      setGrade(currentUser.grade || '');
      setMajor(currentUser.major || '');
      setSchool(currentUser.school || SCHOOL_NAME);
      setNisn(currentUser.nisn || '');
      setSubjectTaught(currentUser.subjectTaught || '');
      setAvatar(currentUser.avatar);
      setUsernameError('');
      setEmailError('');
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameError('');
    setEmailError('');

    const usernameCheck = validateUsernameForRole(username, currentUser.role);
    if (!usernameCheck.isValid) {
      setUsernameError(usernameCheck.error || 'Username tidak valid.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const isLegacyAdminEmailUnchanged =
      currentUser.role === 'admin' && cleanEmail === currentUser.email.toLowerCase();

    if (!isLegacyAdminEmailUnchanged) {
      const check = validateSchoolEmail(cleanEmail);
      if (!check.isValid) {
        setEmailError(check.error || `Email wajib berakhiran @${SCHOOL_DOMAIN}`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const ok = await updateCurrentProfile({
        name,
        username: usernameCheck.cleanUsername,
        email: cleanEmail,
        grade: currentUser.role === 'siswa' ? grade : undefined,
        major: currentUser.role === 'siswa' ? major : undefined,
        school: school.trim() || SCHOOL_NAME,
        nisn: currentUser.role === 'siswa' ? nisn : undefined,
        subjectTaught: currentUser.role === 'guru' ? subjectTaught : undefined,
        avatar,
      });
      if (ok) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-lg w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-5 transform animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-[#E9D8E0] dark:border-[#442E3B]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#970747] border border-[#E9D8E0] dark:border-[#442E3B]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Edit Profil ({currentUser.role.toUpperCase()})
              </h3>
              <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">Role akun dikunci secara permanen untuk keamanan</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Avatar selector presets */}
          <div className="space-y-2">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Pilih Preset Avatar</label>
            <div className="flex items-center gap-3">
              {defaultAvatarPresets.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAvatar(url)}
                  className={`w-10 h-10 rounded-2xl overflow-hidden border-2 transition-transform cursor-pointer ${
                    avatar === url
                      ? 'border-[#970747] scale-110 shadow-xs ring-2 ring-[#970747]/30'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={url} alt="preset" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Nama Lengkap */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Nama Lengkap</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
            />
          </div>

          {/* Username */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
              <span>Username Akun</span>
              <span className="text-[10px] font-semibold text-[#970747] dark:text-[#E2568D]">
                {currentUser.role === 'admin' ? 'Format khusus Admin' : 'Non-admin'}
              </span>
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
                if (usernameError) setUsernameError('');
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:outline-hidden focus:border-[#970747]"
            />
            {usernameError && (
              <p className="text-[11px] text-[#C43D52] font-semibold flex items-center gap-1 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{usernameError}</span>
              </p>
            )}
          </div>

          {/* Email */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
              <span>Email Akun Sekolah</span>
              <span className="text-[10px] font-bold text-[#970747] dark:text-[#E2568D]">
                Domain @{SCHOOL_DOMAIN}
              </span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError('');
              }}
              placeholder={`nama@${SCHOOL_DOMAIN}`}
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
            />
            {emailError && (
              <p className="text-[11px] text-[#C43D52] font-semibold flex items-center gap-1 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{emailError}</span>
              </p>
            )}
          </div>

          {/* Siswa Fields */}
          {currentUser.role === 'siswa' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Kelas</label>
                  <input
                    type="text"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Jurusan</label>
                  <input
                    type="text"
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">NISN Siswa</label>
                <input
                  type="text"
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono"
                />
              </div>
            </>
          )}

          {/* Guru Fields */}
          {currentUser.role === 'guru' && (
            <div className="space-y-1">
              <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Mata Pelajaran yang Diampu</label>
              <input
                type="text"
                value={subjectTaught}
                onChange={(e) => setSubjectTaught(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
              />
            </div>
          )}

          {/* Sekolah */}
          <div className="space-y-1">
            <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Nama Sekolah</label>
            <input
              type="text"
              required
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
            />
          </div>

          {/* Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
