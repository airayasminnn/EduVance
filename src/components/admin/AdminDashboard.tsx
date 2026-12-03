import React, { useState } from 'react';
import {
  Users,
  GraduationCap,
  Briefcase,
  CheckSquare,
  BookOpen,
  FolderTree,
  Plus,
  Edit2,
  Trash2,
  Shield,
  Activity,
  Layers,
  Search,
  CheckCircle2,
  Clock,
  KeyRound,
  X,
  CheckSquare2,
  Eye,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { StatCard } from '../common/StatCard';
import { Pagination } from '../common/Pagination';
import { MultideleteBar } from '../common/MultideleteBar';
import { TaskSubmissionModal } from '../tasks/TaskSubmissionModal';
import { UserProfile, UserRole, Task } from '../../types';
import { SCHOOL_NAME, SCHOOL_DOMAIN, validateUsernameForRole } from '../../utils/authUtils';

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    isAdminVerified,
    refreshAdminAccounts,
    activePage,
    setActivePage,
    accounts,
    tasks,
    submissions,
    notes,
    subjects,
    categories,
    activityLogs,
    totalSiswaCount,
    totalGuruCount,
    totalTasksCount,
    totalCompletedTasksCount,
    totalPendingTasksCount,
    totalNotesCount,
    createAdminManagedAccount,
    updateUserAccount,
    deleteUserAccount,
    deleteMultipleUserAccounts,
    deleteMultipleTasks,
    addSubject,
    updateSubject,
    deleteSubject,
    addCategory,
    updateCategory,
    deleteCategory,
    deleteTask,
    requestConfirm,
    showToast,
  } = useSchoolHub();

  const [activeTab, setActiveTab] = useState<'overview' | 'siswa' | 'guru' | 'akun' | 'tugas' | 'mapel' | 'kategori'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingTaskDetail, setViewingTaskDetail] = useState<Task | null>(null);

  // Multidelete states
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);

  // Pagination states
  const [accountPage, setAccountPage] = useState(1);
  const [accountPageSize, setAccountPageSize] = useState(10);
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState(10);

  // Verify Admin session & sync authoritative accounts from backend database
  React.useEffect(() => {
    void refreshAdminAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync with sidebar activePage navigation
  React.useEffect(() => {
    if (activePage === 'kelola-siswa') handleTabChange('siswa');
    else if (activePage === 'kelola-guru') handleTabChange('guru');
    else if (activePage === 'kelola-akun') handleTabChange('akun');
    else if (activePage === 'kelola-tugas') handleTabChange('tugas');
    else if (activePage === 'kelola-mapel') handleTabChange('mapel');
    else if (activePage === 'kelola-kategori') handleTabChange('kategori');
    else if (activePage === 'dashboard') handleTabChange('overview');
  }, [activePage]);

  const handleTabChange = (tabId: 'overview' | 'siswa' | 'guru' | 'akun' | 'tugas' | 'mapel' | 'kategori') => {
    setActiveTab(tabId);
    setSearchQuery('');
    setAccountPage(1);
    setTaskPage(1);
    setSelectedAccountIds([]);
    setSelectedTaskIds([]);
    if (tabId === 'siswa') setActivePage('kelola-siswa');
    else if (tabId === 'guru') setActivePage('kelola-guru');
    else if (tabId === 'akun') setActivePage('kelola-akun');
    else if (tabId === 'tugas') setActivePage('kelola-tugas');
    else if (tabId === 'mapel') setActivePage('kelola-mapel');
    else if (tabId === 'kategori') setActivePage('kelola-kategori');
    else if (tabId === 'overview') setActivePage('dashboard');
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setAccountPage(1);
    setTaskPage(1);
  };

  const isProtectedAccount = (acc: UserProfile) =>
    acc.id === currentUser.id || acc.id === 'adm_schoolhub_01' || acc.id === 'usr_admin_001';

  const handleToggleSelectAccount = (id: string) => {
    if (id === currentUser.id || id === 'adm_schoolhub_01' || id === 'usr_admin_001') return;
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllAccounts = (currentPageAccounts: UserProfile[]) => {
    const selectable = currentPageAccounts
      .filter((a) => !isProtectedAccount(a))
      .map((a) => a.id);
    if (selectable.length === 0) return;
    const allSelected = selectable.every((id) => selectedAccountIds.includes(id));
    if (allSelected) {
      setSelectedAccountIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setSelectedAccountIds((prev) => Array.from(new Set([...prev, ...selectable])));
    }
  };

  const handleMultideleteAccounts = () => {
    if (selectedAccountIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Banyak Akun Pengguna',
      message: `Apakah Anda yakin ingin menghapus ${selectedAccountIds.length} akun pengguna yang dipilih? Tindakan ini akan menghapus akun dari sistem secara permanen.`,
      confirmLabel: `Ya, Hapus (${selectedAccountIds.length} Akun)`,
      isDestructive: true,
      onConfirm: async () => {
        const res = await deleteMultipleUserAccounts(selectedAccountIds);
        if (res.success) {
          setSelectedAccountIds([]);
        }
      },
    });
  };

  const handleToggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllTasks = (currentPageTasks: Task[]) => {
    const selectable = currentPageTasks.map((t) => t.id);
    if (selectable.length === 0) return;
    const allSelected = selectable.every((id) => selectedTaskIds.includes(id));
    if (allSelected) {
      setSelectedTaskIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...selectable])));
    }
  };

  const handleMultideleteTasks = () => {
    if (selectedTaskIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Banyak Tugas Sekolah',
      message: `Apakah Anda yakin ingin menghapus ${selectedTaskIds.length} tugas yang dipilih? Data tugas akan dihapus secara permanen.`,
      confirmLabel: `Ya, Hapus (${selectedTaskIds.length} Tugas)`,
      isDestructive: true,
      onConfirm: async () => {
        const ok = await deleteMultipleTasks(selectedTaskIds);
        if (ok) {
          setSelectedTaskIds([]);
        }
      },
    });
  };

  React.useEffect(() => {
    const validAccIds = new Set(accounts.filter((a) => !isProtectedAccount(a)).map((a) => a.id));
    setSelectedAccountIds((prev) => {
      const next = prev.filter((id) => validAccIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [accounts, currentUser.id]);

  React.useEffect(() => {
    const validTaskIds = new Set(tasks.map((t) => t.id));
    setSelectedTaskIds((prev) => {
      const next = prev.filter((id) => validTaskIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [tasks]);

  // Modals state
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [accountFormRole, setAccountFormRole] = useState<UserRole>('siswa');
  const [newAccName, setNewAccName] = useState('');
  const [newAccUsername, setNewAccUsername] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccGrade, setNewAccGrade] = useState('XII RPL 1');
  const [newAccMajor, setNewAccMajor] = useState('Rekayasa Perangkat Lunak');
  const [newAccSubject, setNewAccSubject] = useState('Pemrograman Web');
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);

  // Subject Modal
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [subjectInputValue, setSubjectInputValue] = useState('');
  const [editingSubjectOldName, setEditingSubjectOldName] = useState<string | null>(null);

  // Category Modal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState('amber');
  const [categoryDesc, setCategoryDesc] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

  // Handle Create Account (Admin)
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim() || !newAccUsername.trim() || !newAccEmail.trim() || !newAccPassword) {
      showToast('Harap lengkapi semua bidang yang wajib diisi termasuk kata sandi.', 'warning');
      return;
    }

    const usernameCheck = validateUsernameForRole(newAccUsername, accountFormRole);
    if (!usernameCheck.isValid) {
      showToast(usernameCheck.error || 'Username tidak valid untuk role ini.', 'error');
      return;
    }

    if (newAccPassword.length < 6) {
      showToast('Kata sandi akun baru minimal 6 karakter.', 'warning');
      return;
    }

    setIsCreatingAccount(true);
    try {
      const success = await createAdminManagedAccount({
        name: newAccName.trim(),
        username: usernameCheck.cleanUsername,
        email: newAccEmail.trim().toLowerCase(),
        password: newAccPassword,
        role: accountFormRole,
        grade: accountFormRole === 'siswa' ? newAccGrade : undefined,
        major: accountFormRole === 'siswa' ? newAccMajor : undefined,
        subjectTaught: accountFormRole === 'guru' ? newAccSubject : undefined,
      });

      if (success) {
        setIsAddAccountOpen(false);
        setNewAccName('');
        setNewAccUsername('');
        setNewAccEmail('');
        setNewAccPassword('');
      }
    } finally {
      setIsCreatingAccount(false);
    }
  };

  // Handle Save Subject
  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectInputValue.trim()) return;
    if (editingSubjectOldName) {
      updateSubject(editingSubjectOldName, subjectInputValue.trim());
    } else {
      addSubject(subjectInputValue.trim());
    }
    setIsSubjectModalOpen(false);
    setSubjectInputValue('');
    setEditingSubjectOldName(null);
  };

  // Handle Save Category
  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;
    if (editingCategoryId) {
      updateCategory(
        editingCategoryId,
        categoryName.trim(),
        categoryColor,
        categoryDesc.trim()
      );
    } else {
      addCategory({
        name: categoryName.trim(),
        colorTag: categoryColor,
        description: categoryDesc.trim(),
      });
    }
    setIsCategoryModalOpen(false);
    setCategoryName('');
    setCategoryDesc('');
    setEditingCategoryId(null);
  };

  if (currentUser.role !== 'admin' || !isAdminVerified) {
    return null;
  }

  // Filtered lists
  const query = searchQuery.toLowerCase().trim();

  const studentList = accounts.filter(
    (a) =>
      a.role === 'siswa' &&
      (!query ||
        a.name.toLowerCase().includes(query) ||
        a.email.toLowerCase().includes(query) ||
        a.username.toLowerCase().includes(query) ||
        (a.nisn && a.nisn.toLowerCase().includes(query)) ||
        (a.grade && a.grade.toLowerCase().includes(query)))
  );

  const teacherList = accounts.filter(
    (a) =>
      a.role === 'guru' &&
      (!query ||
        a.name.toLowerCase().includes(query) ||
        a.email.toLowerCase().includes(query) ||
        a.username.toLowerCase().includes(query) ||
        (a.nip && a.nip.toLowerCase().includes(query)) ||
        (a.subjectTaught && a.subjectTaught.toLowerCase().includes(query)))
  );

  const allAccountsList = accounts.filter(
    (a) =>
      !query ||
      a.name.toLowerCase().includes(query) ||
      a.username.toLowerCase().includes(query) ||
      a.email.toLowerCase().includes(query) ||
      a.role.toLowerCase().includes(query)
  );

  const filteredTasks = tasks.filter(
    (t) =>
      !query ||
      t.title.toLowerCase().includes(query) ||
      t.subject.toLowerCase().includes(query) ||
      t.creatorName.toLowerCase().includes(query) ||
      t.description.toLowerCase().includes(query)
  );

  // Pagination slicing
  const totalStudentPages = Math.ceil(studentList.length / accountPageSize) || 1;
  const paginatedStudents = studentList.slice(
    (accountPage - 1) * accountPageSize,
    accountPage * accountPageSize
  );

  const totalTeacherPages = Math.ceil(teacherList.length / accountPageSize) || 1;
  const paginatedTeachers = teacherList.slice(
    (accountPage - 1) * accountPageSize,
    accountPage * accountPageSize
  );

  const totalAllAccountPages = Math.ceil(allAccountsList.length / accountPageSize) || 1;
  const paginatedAllAccounts = allAccountsList.slice(
    (accountPage - 1) * accountPageSize,
    accountPage * accountPageSize
  );

  const totalTaskPages = Math.ceil(filteredTasks.length / taskPageSize) || 1;
  const paginatedTasks = filteredTasks.slice(
    (taskPage - 1) * taskPageSize,
    taskPage * taskPageSize
  );

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#970747] via-[#B5175C] to-[#7D063B] p-6 sm:p-8 text-white shadow-xs border border-[#970747]/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold border border-white/20">
              <Shield className="w-3.5 h-3.5 text-white" />
              <span>Portal Administrator Utama &bull; {SCHOOL_NAME}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Dashboard Administrator
            </h2>
            <p className="text-sm text-white/90 leading-relaxed">
              Selamat datang, <strong>{currentUser.name}</strong>. Anda memiliki izin tertinggi untuk mengelola seluruh data siswa, guru, tugas, dan kurikulum sekolah.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setAccountFormRole('siswa');
                setIsAddAccountOpen(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-white text-[#970747] hover:bg-[#F7E5ED] text-xs font-bold shadow-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#970747]" />
              <span>Tambah Akun Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <StatCard
          title="Total Siswa Terdaftar"
          value={`${totalSiswaCount} Siswa`}
          subtitle={`Siswa aktif ${SCHOOL_NAME}`}
          icon={GraduationCap}
          colorScheme="rose"
          onClick={() => handleTabChange('siswa')}
        />
        <StatCard
          title="Total Tenaga Pendidik"
          value={`${totalGuruCount} Guru`}
          subtitle="Guru pengajar mata pelajaran"
          icon={Briefcase}
          colorScheme="rose"
          onClick={() => handleTabChange('guru')}
        />
        <StatCard
          title="Total Tugas & PR"
          value={`${totalTasksCount} Tugas`}
          subtitle={`${totalCompletedTasksCount} tuntas • ${totalPendingTasksCount} aktif`}
          icon={CheckSquare}
          colorScheme="emerald"
          badge={`${totalCompletedTasksCount} Selesai`}
          onClick={() => handleTabChange('tugas')}
        />
        <StatCard
          title="Catatan Belajar & Kategori"
          value={`${totalNotesCount} Catatan`}
          subtitle={`${categories.length} kategori aktif`}
          icon={BookOpen}
          colorScheme="rose"
          onClick={() => handleTabChange('kategori')}
        />
      </div>

      {/* Admin Tabs Navigation Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-[#E9D8E0] dark:border-[#442E3B]">
        {[
          { id: 'overview', label: 'Ringkasan & Aktivitas', icon: Activity },
          { id: 'siswa', label: `Data Siswa (${totalSiswaCount})`, icon: GraduationCap },
          { id: 'guru', label: `Data Guru (${totalGuruCount})`, icon: Briefcase },
          { id: 'akun', label: `Semua Akun (${accounts.length})`, icon: Users },
          { id: 'tugas', label: `Data Tugas (${totalTasksCount})`, icon: CheckSquare },
          { id: 'mapel', label: `Mata Pelajaran (${subjects.length})`, icon: Layers },
          { id: 'kategori', label: `Kategori Catatan (${categories.length})`, icon: FolderTree },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0 flex items-center gap-2 transition-all cursor-pointer border ${
                isActive
                  ? 'bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#FCF6F9] border-[#970747] dark:border-[#442E3B] shadow-xs'
                  : 'bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#970747] dark:text-[#E2568D]' : ''}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
{/* TAB 1: OVERVIEW & AKTIVITAS SEKOLAH */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent School Activity Logs (7 Cols) */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                <Activity className="w-4 h-4 text-white" />
                <span>Aktivitas Sekolah Realtime</span>
              </h3>
              <span className="text-[11px] text-[#756A73] dark:text-[#C5B4BF]">Live feed</span>
            </div>

            <div className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B] space-y-2">
              {activityLogs.slice(0, 10).map((log) => (
                <div key={log.id} className="pt-2.5 first:pt-0 flex items-start gap-3">
                  <span className="w-2 h-2 rounded-full bg-[#970747] mt-2 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#29212A] dark:text-[#FCF6F9]">
                      <strong className="text-[#29212A] dark:text-white font-bold">{log.userName}</strong>{' '}
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] uppercase font-mono border border-[#E9D8E0] dark:border-[#442E3B]">
                        {log.userRole}
                      </span>{' '}
                      &bull; {log.action}
                    </p>
                    <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Statistics Breakdown (5 Cols) */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
              <Shield className="w-4 h-4 text-white" />
              <span>Statistik Pengguna & Kurikulum</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between">
                <span className="text-[#756A73] dark:text-[#C5B4BF]">Persentase Siswa / Guru</span>
                <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  {Math.round((totalSiswaCount / Math.max(1, accounts.length)) * 100)}% Siswa
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between">
                <span className="text-[#756A73] dark:text-[#C5B4BF]">Tugas yang Sudah Tuntas</span>
                <span className="font-bold text-[#39845A] dark:text-[#4E9A6F]">
                  {totalTasksCount > 0 ? Math.round((totalCompletedTasksCount / totalTasksCount) * 100) : 0}% ({totalCompletedTasksCount}/{totalTasksCount})
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between">
                <span className="text-[#756A73] dark:text-[#C5B4BF]">Total Mata Pelajaran</span>
                <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">{subjects.length} Mapel</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center justify-between">
                <span className="text-[#756A73] dark:text-[#C5B4BF]">Total Kategori Catatan</span>
                <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">{categories.length} Kategori</span>
              </div>
            </div>
          </div>
        </div>
      )}

      
      {/* TAB 2: DATA SISWA */}
      {activeTab === 'siswa' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari siswa berdasarkan nama, email, kelas, NISN..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => {
                  setAccountFormRole('siswa');
                  setIsAddAccountOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Siswa</span>
              </button>
            </div>
          </div>

          {/* Multidelete Action Bar */}
          <MultideleteBar
            selectedCount={selectedAccountIds.length}
            totalSelectableCount={paginatedStudents.filter((s) => !isProtectedAccount(s)).length}
            allSelectableSelected={
              paginatedStudents.filter((s) => !isProtectedAccount(s)).length > 0 &&
              paginatedStudents.filter((s) => !isProtectedAccount(s)).every((s) => selectedAccountIds.includes(s.id))
            }
            onToggleSelectAll={() => handleSelectAllAccounts(paginatedStudents)}
            onClearSelection={() => setSelectedAccountIds([])}
            onDeleteSelected={handleMultideleteAccounts}
            itemLabel="Siswa"
            showSelectAllCheckbox
          />

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih Semua Siswa di Halaman Ini"
                      disabled={paginatedStudents.filter((s) => !isProtectedAccount(s)).length === 0}
                      checked={
                        paginatedStudents.filter((s) => !isProtectedAccount(s)).length > 0 &&
                        paginatedStudents.filter((s) => !isProtectedAccount(s)).every((s) => selectedAccountIds.includes(s.id))
                      }
                      onChange={() => handleSelectAllAccounts(paginatedStudents)}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </th>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas & Jurusan</th>
                  <th className="py-3 px-4">NISN</th>
                  <th className="py-3 px-4">Tugas Tuntas</th>
                  <th className="py-3 px-4">Jam Belajar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
                {paginatedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <GraduationCap className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {searchQuery ? `Tidak ditemukan siswa yang cocok dengan "${searchQuery}"` : 'Belum ada data siswa terdaftar.'}
                      </p>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => handleSearchChange('')}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((siswa) => {
                    const isSelected = selectedAccountIds.includes(siswa.id);
                    return (
                      <tr
                        key={siswa.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                            : 'hover:bg-[#F7E5ED]/40 dark:hover:bg-[#181115]'
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectAccount(siswa.id)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img src={siswa.avatar} alt={siswa.name} className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#970747]/30" />
                            <div>
                              <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">{siswa.name}</p>
                              <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">{siswa.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-[#29212A] dark:text-[#C5B4BF]">
                          {siswa.grade} &bull; {siswa.major}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#756A73] dark:text-[#C5B4BF]">{siswa.nisn || '-'}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border border-[#39845A]/30">
                            {siswa.completedTasksCount || 0} Tugas
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#970747] dark:text-[#E2568D]">
                          {siswa.totalStudyHours || 0} Jam
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() =>
                              requestConfirm({
                                title: 'Hapus Data Siswa?',
                                message: `Apakah Anda yakin ingin menghapus akun siswa "${siswa.name}"?`,
                                confirmLabel: 'Hapus Siswa',
                                isDestructive: true,
                                onConfirm: async () => {
                                  await deleteUserAccount(siswa.id);
                                },
                              })
                            }
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                            title="Hapus Siswa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination for Siswa */}
            <Pagination
              currentPage={accountPage}
              totalPages={totalStudentPages}
              totalItems={studentList.length}
              pageSize={accountPageSize}
              onPageChange={setAccountPage}
              onPageSizeChange={(size) => {
                setAccountPageSize(size);
                setAccountPage(1);
              }}
              itemName="siswa"
            />
          </div>
        </div>
      )}

      {/* TAB 3: DATA GURU */}
      {activeTab === 'guru' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari guru berdasarkan nama, email, mapel, NIP..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => {
                setAccountFormRole('guru');
                setIsAddAccountOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Guru</span>
            </button>
          </div>

          {/* Multidelete Action Bar for Guru */}
          <MultideleteBar
            selectedCount={selectedAccountIds.length}
            totalSelectableCount={paginatedTeachers.filter((g) => !isProtectedAccount(g)).length}
            allSelectableSelected={
              paginatedTeachers.filter((g) => !isProtectedAccount(g)).length > 0 &&
              paginatedTeachers.filter((g) => !isProtectedAccount(g)).every((g) => selectedAccountIds.includes(g.id))
            }
            onToggleSelectAll={() => handleSelectAllAccounts(paginatedTeachers)}
            onClearSelection={() => setSelectedAccountIds([])}
            onDeleteSelected={handleMultideleteAccounts}
            itemLabel="Guru"
            showSelectAllCheckbox
          />

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih Semua Guru di Halaman Ini"
                      disabled={paginatedTeachers.filter((g) => !isProtectedAccount(g)).length === 0}
                      checked={
                        paginatedTeachers.filter((g) => !isProtectedAccount(g)).length > 0 &&
                        paginatedTeachers.filter((g) => !isProtectedAccount(g)).every((g) => selectedAccountIds.includes(g.id))
                      }
                      onChange={() => handleSelectAllAccounts(paginatedTeachers)}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </th>
                  <th className="py-3 px-4">Nama Guru</th>
                  <th className="py-3 px-4">Mata Pelajaran yang Diampu</th>
                  <th className="py-3 px-4">NIP</th>
                  <th className="py-3 px-4">Kontak / Email</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
                {paginatedTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <Briefcase className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {searchQuery ? `Tidak ditemukan guru yang cocok dengan "${searchQuery}"` : 'Belum ada data guru terdaftar.'}
                      </p>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => handleSearchChange('')}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedTeachers.map((guru) => {
                    const isSelected = selectedAccountIds.includes(guru.id);
                    return (
                      <tr
                        key={guru.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                            : 'hover:bg-[#F7E5ED]/40 dark:hover:bg-[#181115]'
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectAccount(guru.id)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <img src={guru.avatar} alt={guru.name} className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#970747]/30" />
                            <div>
                              <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">{guru.name}</p>
                              <p className="text-[10px] text-[#970747] dark:text-[#E2568D] font-bold uppercase">Guru Pendidik</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                          {guru.subjectTaught || 'Umum'}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#756A73] dark:text-[#C5B4BF]">{guru.nip || '-'}</td>
                        <td className="py-3.5 px-4 text-[#756A73] dark:text-[#C5B4BF]">{guru.email}</td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() =>
                              requestConfirm({
                                title: 'Hapus Data Guru?',
                                message: `Apakah Anda yakin ingin menghapus akun guru "${guru.name}"?`,
                                confirmLabel: 'Hapus Guru',
                                isDestructive: true,
                                onConfirm: async () => {
                                  await deleteUserAccount(guru.id);
                                },
                              })
                            }
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                            title="Hapus Guru"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination for Guru */}
            <Pagination
              currentPage={accountPage}
              totalPages={totalTeacherPages}
              totalItems={teacherList.length}
              pageSize={accountPageSize}
              onPageChange={setAccountPage}
              onPageSizeChange={(size) => {
                setAccountPageSize(size);
                setAccountPage(1);
              }}
              itemName="guru"
            />
          </div>
        </div>
      )}

      {/* TAB 4: SEMUA AKUN & KEAMANAN */}
      {activeTab === 'akun' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari semua akun berdasarkan nama, username, email..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => {
                setAccountFormRole('siswa');
                setIsAddAccountOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Pengguna</span>
            </button>
          </div>

          {/* Multidelete Action Bar for Akun */}
          <MultideleteBar
            selectedCount={selectedAccountIds.length}
            totalSelectableCount={paginatedAllAccounts.filter((a) => !isProtectedAccount(a)).length}
            allSelectableSelected={
              paginatedAllAccounts.filter((a) => !isProtectedAccount(a)).length > 0 &&
              paginatedAllAccounts.filter((a) => !isProtectedAccount(a)).every((a) => selectedAccountIds.includes(a.id))
            }
            onToggleSelectAll={() => handleSelectAllAccounts(paginatedAllAccounts)}
            onClearSelection={() => setSelectedAccountIds([])}
            onDeleteSelected={handleMultideleteAccounts}
            itemLabel="Akun"
            showSelectAllCheckbox
          />

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih Semua Akun"
                      disabled={paginatedAllAccounts.filter((a) => !isProtectedAccount(a)).length === 0}
                      checked={
                        paginatedAllAccounts.filter((a) => !isProtectedAccount(a)).length > 0 &&
                        paginatedAllAccounts
                          .filter((a) => !isProtectedAccount(a))
                          .every((a) => selectedAccountIds.includes(a.id))
                      }
                      onChange={() => handleSelectAllAccounts(paginatedAllAccounts)}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </th>
                  <th className="py-3 px-4">Nama & Username</th>
                  <th className="py-3 px-4">Role Pengguna</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
                {paginatedAllAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <Users className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {searchQuery ? `Tidak ditemukan akun yang cocok dengan "${searchQuery}"` : 'Belum ada akun terdaftar.'}
                      </p>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => handleSearchChange('')}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedAllAccounts.map((acc) => {
                    const isProtected = acc.id === currentUser.id || acc.id === 'adm_schoolhub_01' || acc.id === 'usr_admin_001';
                    const isSelected = selectedAccountIds.includes(acc.id);
                    return (
                      <tr
                        key={acc.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                            : 'hover:bg-[#F7E5ED]/40 dark:hover:bg-[#181115]'
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center">
                          <input
                            type="checkbox"
                            disabled={isProtected}
                            checked={isSelected}
                            onChange={() => handleToggleSelectAccount(acc.id)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            title={isProtected ? 'Akun ini dilindungi dari penghapusan' : 'Pilih akun'}
                          />
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#29212A] dark:text-[#FCF6F9]">
                          {acc.name}{' '}
                          <span className="font-mono text-[#756A73] dark:text-[#C5B4BF] text-[10px]">
                            (@{acc.username})
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              acc.role === 'admin'
                                ? 'bg-[#970747] text-white border-[#970747]'
                                : acc.role === 'guru'
                                ? 'bg-[#F7E5ED] text-[#970747] border-[#E9D8E0] dark:bg-[#321C28] dark:text-[#E2568D]'
                                : 'bg-[#EAF5EF] text-[#39845A] border-[#39845A]/30 dark:bg-[#1E3326] dark:text-[#39845A]'
                            }`}
                          >
                            {acc.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[#756A73] dark:text-[#C5B4BF]">{acc.email}</td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-[#39845A] dark:text-[#4E9A6F] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Aktif</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!isProtected ? (
                            <button
                              onClick={() =>
                                requestConfirm({
                                  title: 'Hapus Akun Pengguna?',
                                  message: `Apakah Anda yakin ingin menghapus akun "${acc.name}"?`,
                                  confirmLabel: 'Hapus Akun',
                                  isDestructive: true,
                                  onConfirm: async () => {
                                    await deleteUserAccount(acc.id);
                                  },
                                })
                              }
                              className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                              title="Hapus Akun"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF] font-mono italic">Dilindungi</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination for All Accounts */}
            <Pagination
              currentPage={accountPage}
              totalPages={totalAllAccountPages}
              totalItems={allAccountsList.length}
              pageSize={accountPageSize}
              onPageChange={setAccountPage}
              onPageSizeChange={(size) => {
                setAccountPageSize(size);
                setAccountPage(1);
              }}
              itemName="akun"
            />
          </div>
        </div>
      )}

      {/* TAB 5: DATA TUGAS & PR */}
      {activeTab === 'tugas' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Cari tugas berdasarkan judul, mapel, pembuat..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <h3 className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF]">
              Total {filteredTasks.length} Tugas
            </h3>
          </div>

          {/* Multidelete Action Bar for Tasks */}
          <MultideleteBar
            selectedCount={selectedTaskIds.length}
            totalSelectableCount={paginatedTasks.length}
            allSelectableSelected={
              paginatedTasks.length > 0 &&
              paginatedTasks.every((t) => selectedTaskIds.includes(t.id))
            }
            onToggleSelectAll={() => handleSelectAllTasks(paginatedTasks)}
            onClearSelection={() => setSelectedTaskIds([])}
            onDeleteSelected={handleMultideleteTasks}
            itemLabel="Tugas"
            showSelectAllCheckbox
          />

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih Semua Tugas"
                      disabled={paginatedTasks.length === 0}
                      checked={
                        paginatedTasks.length > 0 &&
                        paginatedTasks.every((t) => selectedTaskIds.includes(t.id))
                      }
                      onChange={() => handleSelectAllTasks(paginatedTasks)}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </th>
                  <th className="py-3 px-4">Judul Tugas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Pembuat (Guru/Admin)</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Status Global</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0]/60 dark:divide-[#442E3B]">
                {paginatedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <CheckSquare className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {searchQuery ? `Tidak ditemukan tugas yang cocok dengan "${searchQuery}"` : 'Belum ada tugas dibuat.'}
                      </p>
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => handleSearchChange('')}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedTasks.map((task) => {
                    const isSelected = selectedTaskIds.includes(task.id);
                    return (
                      <tr
                        key={task.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                            : 'hover:bg-[#F7E5ED]/40 dark:hover:bg-[#181115]'
                        }`}
                      >
                        <td className="py-3.5 px-4 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectTask(task.id)}
                            className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                          />
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#29212A] dark:text-[#FCF6F9] max-w-xs truncate">
                          {task.title}
                        </td>
                        <td className="py-3.5 px-4 text-[#970747] dark:text-[#E2568D] font-semibold">
                          {task.subject}
                        </td>
                        <td className="py-3.5 px-4 text-[#756A73] dark:text-[#C5B4BF]">
                          {task.creatorName} ({task.creatorRole})
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#756A73] dark:text-[#C5B4BF]">
                          {new Date(task.deadline).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              task.status === 'completed'
                                ? 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border-[#39845A]/30'
                                : 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#E2568D] border-[#970747]/40'
                            }`}
                          >
                            {task.status === 'completed' ? 'Tuntas' : 'Aktif'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewingTaskDetail(task)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F7E5ED] hover:bg-[#970747] text-[#970747] hover:text-white dark:bg-[#351C29] dark:text-[#E2568D] dark:hover:bg-[#970747] dark:hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                            title="Lihat Tugas & Preview Pengumpulan Siswa"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>
                              Lihat Tugas ({submissions.filter((s) => s.taskId === task.id).length})
                            </span>
                          </button>
                          <button
                            onClick={() =>
                              requestConfirm({
                                title: 'Hapus Tugas Sekolah?',
                                message: `Apakah Anda yakin ingin menghapus tugas "${task.title}"?`,
                                confirmLabel: 'Hapus Tugas',
                                isDestructive: true,
                                onConfirm: async () => {
                                  await deleteTask(task.id);
                                },
                              })
                            }
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                            title="Hapus Tugas"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination for Tasks */}
            <Pagination
              currentPage={taskPage}
              totalPages={totalTaskPages}
              totalItems={filteredTasks.length}
              pageSize={taskPageSize}
              onPageChange={setTaskPage}
              onPageSizeChange={(size) => {
                setTaskPageSize(size);
                setTaskPage(1);
              }}
              itemName="tugas"
            />
          </div>
        </div>
      )}
{/* TAB 6: DATA MATA PELAJARAN */}
      {activeTab === 'mapel' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Kurikulum Mata Pelajaran ({subjects.length})
              </h3>
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
                Kelola daftar mata pelajaran yang diajarkan di sekolah
              </p>
            </div>
            <button
              onClick={() => {
                setEditingSubjectOldName(null);
                setSubjectInputValue('');
                setIsSubjectModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mata Pelajaran</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {subjects.map((sub, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs flex items-center justify-between group hover:border-[#970747] transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#970747]" />
                  <span className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">{sub}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingSubjectOldName(sub);
                      setSubjectInputValue(sub);
                      setIsSubjectModalOpen(true);
                    }}
                    className="p-1 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#181115] transition-colors"
                    title="Edit Nama Mapel"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      requestConfirm({
                        title: 'Hapus Mata Pelajaran?',
                        message: `Apakah Anda yakin ingin menghapus "${sub}" dari kurikulum?`,
                        confirmLabel: 'Hapus Mapel',
                        isDestructive: true,
                        onConfirm: () => deleteSubject(sub),
                      })
                    }
                    className="p-1 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors"
                    title="Hapus Mapel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: KATEGORI CATATAN BELAJAR */}
      {activeTab === 'kategori' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Kelola Kategori Catatan Belajar ({categories.length})
              </h3>
              <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
                Setiap perubahan nama kategori akan otomatis memperbarui seluruh catatan terkait
              </p>
            </div>
            <button
              onClick={() => {
                setEditingCategoryId(null);
                setCategoryName('');
                setCategoryDesc('');
                setIsCategoryModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Kategori Baru</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const notesUsingCount = notes.filter((n) => n.categoryId === cat.id).length;
              return (
                <div
                  key={cat.id}
                  className="p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3 relative group hover:border-[#970747] transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#970747] uppercase border border-[#E9D8E0] dark:border-[#442E3B]">
                      {notesUsingCount} Catatan
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingCategoryId(cat.id);
                          setCategoryName(cat.name);
                          setCategoryColor(cat.colorTag);
                          setCategoryDesc(cat.description || '');
                          setIsCategoryModalOpen(true);
                        }}
                        className="p-1 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#181115] transition-colors"
                        title="Edit Kategori"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          requestConfirm({
                            title: 'Hapus Kategori Catatan?',
                            message: `Apakah Anda yakin ingin menghapus kategori "${cat.name}"? Catatan di dalamnya akan dialihkan ke kategori umum.`,
                            confirmLabel: 'Hapus Kategori',
                            isDestructive: true,
                            onConfirm: () => deleteCategory(cat.id),
                          })
                        }
                        className="p-1 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors"
                        title="Hapus Kategori"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-base font-extrabold text-[#29212A] dark:text-[#FCF6F9]">
                    {cat.name}
                  </h4>

                  <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed">
                    {cat.description || 'Tidak ada deskripsi khusus.'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal: Tambah Akun Baru */}
      {isAddAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-md w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Tambah Akun Baru
              </h3>
              <button onClick={() => setIsAddAccountOpen(false)} className="text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Pilih Role</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['siswa', 'guru', 'admin'] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAccountFormRole(r)}
                      className={`py-1.5 rounded-xl font-bold uppercase transition-all cursor-pointer border ${
                        accountFormRole === r
                          ? 'bg-[#970747] text-white border-[#970747]'
                          : 'bg-[#F7E5ED] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  placeholder="Contoh: Rian Anggara"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
                  <span>Username</span>
                  <span className="text-[10px] font-semibold text-[#970747] dark:text-[#E2568D]">
                    {accountFormRole === 'admin' ? 'Wajib awalan admin. / adm_' : 'Non-admin'}
                  </span>
                </label>
                <input
                  type="text"
                  required
                  value={newAccUsername}
                  onChange={(e) => setNewAccUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  placeholder={accountFormRole === 'admin' ? 'contoh: admin.kurikulum' : 'contoh: rian.student'}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-mono focus:outline-hidden focus:border-[#970747]"
                />
                <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">
                  {accountFormRole === 'admin'
                    ? 'Akun Admin wajib memakai username khusus Admin (admin.*, adm_*, dll) dan dikelola terpisah dari Guru/Siswa.'
                    : 'Username Guru & Siswa tidak diperbolehkan menggunakan prefix atau nama khusus Admin.'}
                </p>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center justify-between">
                  <span>Email Sekolah</span>
                  <span className="text-[10px] font-bold text-[#970747] dark:text-[#E2568D]">
                    Wajib @{SCHOOL_DOMAIN}
                  </span>
                </label>
                <input
                  type="email"
                  required
                  value={newAccEmail}
                  onChange={(e) => setNewAccEmail(e.target.value)}
                  placeholder={`rian@${SCHOOL_DOMAIN}`}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Kata Sandi Awal <span className="text-[#C43D52]">* (min. 6)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newAccPassword}
                  onChange={(e) => setNewAccPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              {accountFormRole === 'siswa' && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Kelas</label>
                    <input
                      type="text"
                      value={newAccGrade}
                      onChange={(e) => setNewAccGrade(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Jurusan</label>
                    <input
                      type="text"
                      value={newAccMajor}
                      onChange={(e) => setNewAccMajor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
                    />
                  </div>
                </div>
              )}

              {accountFormRole === 'guru' && (
                <div className="space-y-1">
                  <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Mapel yang Diampu</label>
                  <input
                    type="text"
                    value={newAccSubject}
                    onChange={(e) => setNewAccSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E9D8E0] dark:border-[#442E3B]">
                <button
                  type="button"
                  onClick={() => setIsAddAccountOpen(false)}
                  className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#181115] font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAccount}
                  className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] disabled:opacity-50 text-white font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  {isCreatingAccount ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Subject Add/Edit */}
      {isSubjectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-sm w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              {editingSubjectOldName ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
            </h3>
            <form onSubmit={handleSaveSubject} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={subjectInputValue}
                onChange={(e) => setSubjectInputValue(e.target.value)}
                placeholder="Nama Mata Pelajaran..."
                className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
              />
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSubjectModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#181115]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Category Add/Edit */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#29212A]/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-md w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              {editingCategoryId ? 'Edit Kategori Catatan' : 'Tambah Kategori Baru'}
            </h3>
            <form onSubmit={handleSaveCategory} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Nama Kategori</label>
                <input
                  type="text"
                  required
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="Contoh: Rangkuman Praktikum"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-bold focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Deskripsi Kategori</label>
                <textarea
                  rows={2}
                  value={categoryDesc}
                  onChange={(e) => setCategoryDesc(e.target.value)}
                  placeholder="Tujuan atau cakupan materi kategori ini..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] resize-none focus:outline-hidden focus:border-[#970747]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-[#756A73] dark:text-[#C5B4BF] hover:bg-[#F7E5ED] dark:hover:bg-[#181115]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold shadow-xs"
                >
                  Simpan Kategori
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingTaskDetail && (
        <TaskSubmissionModal
          task={viewingTaskDetail}
          onClose={() => setViewingTaskDetail(null)}
        />
      )}
    </div>
  );
};
