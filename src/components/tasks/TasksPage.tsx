import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  Plus,
  Filter,
  ArrowUpDown,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Search,
  BookOpen,
  Eye,
  ShieldAlert,
  Info,
  X,
  Upload,
  RefreshCw,
  User,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { Task, Priority, TaskStatus } from '../../types';
import { TaskModal } from './TaskModal';
import { TaskSubmissionModal } from './TaskSubmissionModal';
import { Pagination } from '../common/Pagination';

export const TasksPage: React.FC = () => {
  const {
    currentUser,
    tasks,
    isTasksLoading,
    tasksError,
    reloadTasksAndNotifications,
    selectedTaskIdForDetail,
    setSelectedTaskIdForDetail,
    addTask,
    updateTask,
    deleteTask,
    deleteMultipleTasks,
    toggleTaskStatus,
    subjects,
    submissions,
    requestConfirm,
    showToast,
  } = useSchoolHub();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'deadline_asc' | 'deadline_desc' | 'priority_high'>('deadline_asc');

  // Multi-delete (Guru/Admin only) & Pagination states
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setCurrentPage(1);
    setSelectedTaskIds([]);
  };

  const handleToggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // RBAC Permission Check
  const canManageTasks = currentUser.role === 'guru' || currentUser.role === 'admin';
  const canModifyTask = (task: Task) =>
    currentUser.role === 'admin' || (currentUser.role === 'guru' && task.createdBy === currentUser.id);

  const handleSelectAllTasksOnPage = (pageTasks: Task[]) => {
    const selectable = pageTasks.filter(canModifyTask).map((t) => t.id);
    const allSelected = selectable.length > 0 && selectable.every((id) => selectedTaskIds.includes(id));
    if (allSelected) {
      setSelectedTaskIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...selectable])));
    }
  };

  const handleMultideleteTasks = () => {
    if (!canManageTasks || selectedTaskIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Banyak Tugas Sekolah',
      message: `Apakah Anda yakin ingin menghapus ${selectedTaskIds.length} tugas yang dipilih? Tindakan ini akan menghapus tugas dari seluruh akun siswa secara permanen.`,
      confirmLabel: `Ya, Hapus (${selectedTaskIds.length} Tugas)`,
      isDestructive: true,
      onConfirm: async () => {
        await deleteMultipleTasks(selectedTaskIds);
        setSelectedTaskIds([]);
      },
    });
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [viewingDetailTask, setViewingDetailTask] = useState<Task | null>(null);

  // Open task detail automatically when navigated via Notification click
  useEffect(() => {
    if (!selectedTaskIdForDetail) return;
    const target = tasks.find((t) => t.id === selectedTaskIdForDetail);
    if (target) {
      setViewingDetailTask(target);
      setSelectedTaskIdForDetail(null);
    } else if (!isTasksLoading) {
      setSelectedTaskIdForDetail(null);
    }
  }, [selectedTaskIdForDetail, tasks, isTasksLoading, setSelectedTaskIdForDetail]);

  // Keep opened detail modal synced with real-time task edits/deletes
  useEffect(() => {
    if (!viewingDetailTask) return;
    const latest = tasks.find((t) => t.id === viewingDetailTask.id);
    if (!latest) {
      setViewingDetailTask(null);
    } else if (latest !== viewingDetailTask) {
      setViewingDetailTask(latest);
    }
  }, [tasks, viewingDetailTask]);

  // Deadline evaluation helper
  const getDeadlineInfo = (deadlineStr: string, isCompleted: boolean) => {
    if (isCompleted) {
      return {
        label: 'Selesai',
        badgeClass: 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border border-[#39845A]/30 font-bold',
        cardBorder: 'border-l-[#39845A]',
      };
    }

    const now = new Date().getTime();
    const target = new Date(deadlineStr).getTime();
    const diffHours = (target - now) / (1000 * 3600);

    if (diffHours < 0) {
      return {
        label: 'Terlewat',
        badgeClass: 'bg-[#C43D52] text-white font-bold',
        cardBorder: 'border-l-[#C43D52]',
      };
    } else if (diffHours <= 24) {
      return {
        label: `${Math.round(diffHours)} jam lagi (Sangat Dekat)`,
        badgeClass: 'bg-[#FDECEF] text-[#C43D52] dark:bg-[#381B23] dark:text-[#D45468] border border-[#C43D52]/30 font-bold',
        cardBorder: 'border-l-[#C43D52]',
      };
    } else if (diffHours <= 72) {
      const days = Math.ceil(diffHours / 24);
      return {
        label: `${days} hari lagi (Mendekati)`,
        badgeClass: 'bg-[#F7E5ED] text-[#970747] dark:bg-[#321C28] dark:text-[#970747] border border-[#970747]/40 font-bold',
        cardBorder: 'border-l-[#970747]',
      };
    } else {
      const days = Math.ceil(diffHours / 24);
      return {
        label: `${days} hari lagi (Masih Lama)`,
        badgeClass: 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#39845A] border border-[#39845A]/30 font-medium',
        cardBorder: 'border-l-[#39845A]',
      };
    }
  };

  const getPriorityBadge = (priority: Priority) => {
    switch (priority) {
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDECEF] dark:bg-[#381B23] text-[#C43D52] border border-[#C43D52]/30">
            Tinggi
          </span>
        );
      case 'medium':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#970747] border border-[#970747]/40">
            Sedang
          </span>
        );
      case 'low':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF5EF] dark:bg-[#1E3326] text-[#39845A] dark:text-[#39845A] border border-[#39845A]/30">
            Rendah
          </span>
        );
    }
  };

  // Filter tasks based on search, status, and subject
  const filteredTasks = tasks
    .filter((task) => {
      // Search
      const matchSearch =
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;

      // Subject Filter
      if (subjectFilter !== 'all' && task.subject !== subjectFilter) {
        return false;
      }

      // Status Filter
      if (statusFilter !== 'all') {
        const isCompleted =
          currentUser.role === 'siswa'
            ? (task.completedByStudentIds && task.completedByStudentIds.includes(currentUser.id)) || task.status === 'completed'
            : task.status === 'completed';

        if (statusFilter === 'completed' && !isCompleted) return false;
        if (statusFilter === 'pending' && isCompleted) return false;
      }

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'deadline_asc') {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      }
      if (sortBy === 'deadline_desc') {
        return new Date(b.deadline).getTime() - new Date(a.deadline).getTime();
      }
      if (sortBy === 'priority_high') {
        const weight: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
        return weight[b.priority] - weight[a.priority];
      }
      return 0;
    });

  const handleEdit = (task: Task) => {
    if (!canModifyTask(task)) {
      showToast('Akses ditolak: Anda hanya dapat mengubah tugas yang Anda buat sendiri.', 'error');
      return;
    }
    setEditingTask(task);
    setIsModalOpen(true);
  };

  const handleDelete = (task: Task) => {
    if (!canModifyTask(task)) {
      showToast('Akses ditolak: Anda hanya dapat menghapus tugas yang Anda buat sendiri.', 'error');
      return;
    }
    requestConfirm({
      title: 'Hapus Tugas Sekolah?',
      message: `Apakah Anda yakin ingin menghapus tugas "${task.title}"? Aksi ini akan menghapus tugas dari seluruh akun siswa.`,
      confirmLabel: 'Hapus Tugas',
      isDestructive: true,
      onConfirm: async () => {
        await deleteTask(task.id);
      },
    });
  };

  // Counts for tabs
  const totalPages = Math.ceil(filteredTasks.length / pageSize) || 1;
  const paginatedTasks = filteredTasks.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const myCompletedCount = tasks.filter((t) =>
    currentUser.role === 'siswa'
      ? (t.completedByStudentIds && t.completedByStudentIds.includes(currentUser.id)) || t.status === 'completed'
      : t.status === 'completed'
  ).length;

  const myPendingCount = tasks.length - myCompletedCount;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#970747] dark:text-[#970747] uppercase tracking-wider mb-1">
            <CheckSquare className="w-4 h-4" />
            <span>Manajemen Tugas & PR</span>
          </div>
          <h2 className="text-2xl font-black text-[#29212A] dark:text-[#FCF6F9] tracking-tight">
            {currentUser.role === 'siswa' ? 'Tugas & PR Saya' : 'Kelola Tugas Sekolah'}
          </h2>
          <p className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            {currentUser.role === 'siswa'
              ? 'Pantau tenggat waktu tugas, periksa detail materi, dan tandai jika sudah tuntas'
              : 'Terbitkan tugas baru, perbarui instruksi, dan pantau pengumpulan siswa'}
          </p>
        </div>

        {/* RBAC: ONLY Guru & Admin can create tasks */}
        {canManageTasks && (
          <button
            onClick={() => {
              setEditingTask(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs shadow-xs flex items-center gap-2 active:scale-95 transition-all self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Tugas Baru</span>
          </button>
        )}
      </div>

      {/* Role permission info banner for Siswa */}
      {!canManageTasks && (
        <div className="p-3.5 rounded-2xl bg-[#F7E5ED] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-center gap-3 text-xs text-[#29212A] dark:text-[#FCF6F9]">
          <Info className="w-4 h-4 text-[#970747] dark:text-[#970747] shrink-0" />
          <span>
            <strong>Hak Akses Siswa:</strong> Anda dapat melihat seluruh daftar tugas dari Guru secara real-time, membuka detail materi, serta mengumpulkan jawaban Anda. Perubahan data tugas hanya dapat dilakukan oleh Guru Pengajar atau Admin.
          </span>
        </div>
      )}

      {/* Server Error Banner with Retry */}
      {tasksError && (
        <div className="p-3.5 rounded-2xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#C43D52]/40 flex items-center justify-between gap-3 text-xs text-[#C43D52] dark:text-[#F48797]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{tasksError}</span>
          </div>
          <button
            type="button"
            onClick={reloadTasksAndNotifications}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#251A20] border border-[#C43D52]/30 text-[#C43D52] font-bold hover:bg-[#F7E5ED] cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>
      )}

      {/* Filter and Search Control Bar */}
      <div className="p-4 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#F7E5ED] dark:bg-[#181115] rounded-2xl border border-[#E9D8E0] dark:border-[#442E3B] self-start">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-[#970747] text-white shadow-2xs'
                  : 'text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
              }`}
            >
              Semua ({tasks.length})
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === 'pending'
                  ? 'bg-[#970747] text-white shadow-2xs'
                  : 'text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
              }`}
            >
              Belum Selesai ({myPendingCount})
            </button>
            <button
              onClick={() => setStatusFilter('completed')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                statusFilter === 'completed'
                  ? 'bg-[#970747] text-white shadow-2xs'
                  : 'text-[#756A73] hover:text-[#29212A] dark:text-[#C5B4BF] dark:hover:text-[#FCF6F9]'
              }`}
            >
              Selesai ({myCompletedCount})
            </button>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#756A73] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari tugas berdasarkan judul atau mapel..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] placeholder:text-[#756A73] focus:outline-hidden focus:border-[#970747]"
            />
          </div>
        </div>

        {/* Secondary filters: Subject & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E9D8E0]/60 dark:border-[#442E3B] text-xs">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#756A73]" />
            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Mata Pelajaran:</span>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747]"
            >
              <option value="all">Semua Mata Pelajaran</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#756A73]" />
            <span className="font-semibold text-[#756A73] dark:text-[#C5B4BF]">Urutkan:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-[#29212A] dark:text-[#FCF6F9] font-medium focus:outline-hidden focus:border-[#970747]"
            >
              <option value="deadline_asc">Deadline Terdekat</option>
              <option value="deadline_desc">Deadline Terjauh</option>
              <option value="priority_high">Prioritas Tertinggi</option>
            </select>
          </div>
        </div>
      </div>

      {/* Multidelete Action Bar for Guru & Admin */}
      {canManageTasks && selectedTaskIds.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#970747] text-white flex items-center justify-between shadow-md animate-in slide-in-from-top-2">
          <span className="text-xs font-bold">
            {selectedTaskIds.length} Tugas terpilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTaskIds([])}
              className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              Batal Pilihan
            </button>
            <button
              type="button"
              onClick={handleMultideleteTasks}
              className="px-4 py-1.5 rounded-xl bg-white text-[#970747] hover:bg-[#F7E5ED] text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#970747]" />
              <span>Hapus yang Dipilih</span>
            </button>
          </div>
        </div>
      )}

      {/* Select All on Page helper for Guru / Admin */}
      {canManageTasks && paginatedTasks.length > 0 && (
        <div className="flex items-center justify-between px-2 pt-1">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={
                paginatedTasks.length > 0 &&
                paginatedTasks.every((t) => selectedTaskIds.includes(t.id))
              }
              onChange={() => handleSelectAllTasksOnPage(paginatedTasks)}
              className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
            />
            <span>Pilih Semua Tugas pada Halaman Ini</span>
          </label>
          <span className="text-xs text-[#756A73] dark:text-[#C5B4BF]">
            Halaman {currentPage} dari {totalPages}
          </span>
        </div>
      )}

      {/* Deadline Legend */}
      <div className="flex flex-wrap items-center gap-3 px-2 text-[11px] text-[#756A73] dark:text-[#C5B4BF]">
        <span className="font-bold text-[#29212A] dark:text-[#FCF6F9]">Indikator Deadline:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C43D52]" />
          <span>Merah = Sangat Dekat (&lt; 24 jam)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#C58A24]" />
          <span>Kuning = Mendekati (1-3 hari)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#39845A]" />
          <span>Hijau = Masih Lama (&gt; 3 hari)</span>
        </span>
      </div>

      {/* Task Cards List */}
      <div className="space-y-3">
        {isTasksLoading && tasks.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 shadow-2xs">
            <RefreshCw className="w-10 h-10 text-[#970747] animate-spin mx-auto" />
            <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              Memuat Daftar Tugas &amp; PR...
            </h4>
            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] max-w-sm mx-auto">
              Menyinkronkan tugas terbaru dari database sekolah.
            </p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] space-y-3 shadow-2xs">
            <CheckCircle2 className="w-12 h-12 text-[#E9D8E0] dark:text-[#442E3B] mx-auto" />
            <h4 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
              {tasks.length === 0 ? 'Belum ada tugas dari Guru' : 'Tidak ada tugas yang sesuai filter'}
            </h4>
            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] max-w-sm mx-auto">
              {tasks.length === 0
                ? 'Tugas baru yang diberikan Guru akan langsung muncul di halaman ini secara otomatis.'
                : 'Sesuaikan kata kunci pencarian atau ubah filter status tugas.'}
            </p>
          </div>
        ) : (
          paginatedTasks.map((task) => {
            const isCompleted =
              currentUser.role === 'siswa'
                ? (task.completedByStudentIds && task.completedByStudentIds.includes(currentUser.id)) || task.status === 'completed'
                : task.status === 'completed';

            const deadlineInfo = getDeadlineInfo(task.deadline, isCompleted);

            return (
              <div
                key={task.id}
                className={`p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 ${deadlineInfo.cardBorder} ${
                  isCompleted ? 'opacity-75 dark:opacity-60 bg-[#F7E5ED]/40 dark:bg-[#181115]/60' : ''
                }`}
              >
                {/* Left: Checkbox + Info */}
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  {canManageTasks && canModifyTask(task) && (
                    <input
                      type="checkbox"
                      checked={selectedTaskIds.includes(task.id)}
                      onChange={() => handleToggleSelectTask(task.id)}
                      className="mt-1 w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] shrink-0 cursor-pointer"
                      title="Pilih tugas untuk tindakan massal"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => toggleTaskStatus(task.id)}
                    className={`mt-0.5 w-6 h-6 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      isCompleted
                        ? 'bg-[#970747] border-[#970747] text-white'
                        : 'border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]'
                    }`}
                    title={isCompleted ? 'Batalkan Status Selesai' : 'Tandai Tugas Selesai'}
                  >
                    {isCompleted && <CheckSquare className="w-4 h-4 text-white" />}
                  </button>

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider">
                        {task.subject}
                      </span>
                      {getPriorityBadge(task.priority)}
                      <span className={`text-[10px] px-2.5 py-0.5 rounded-full ${deadlineInfo.badgeClass}`}>
                        {deadlineInfo.label}
                      </span>
                    </div>

                    <h3
                      onClick={() => setViewingDetailTask(task)}
                      className={`text-sm sm:text-base font-bold text-[#29212A] dark:text-[#FCF6F9] leading-snug cursor-pointer hover:text-[#970747] dark:hover:text-[#E2568D] transition-colors ${
                        isCompleted ? 'line-through text-[#756A73] dark:text-[#C5B4BF]' : ''
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed line-clamp-2">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#756A73] dark:text-[#C5B4BF] pt-0.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#29212A] dark:text-[#FCF6F9]">
                        <User className="w-3.5 h-3.5 text-[#970747]" />
                        Guru: {task.creatorName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#756A73]" />
                        Diberikan:{' '}
                        {new Date(task.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="w-3.5 h-3.5 text-[#970747]" />
                        Deadline:{' '}
                        {new Date(task.deadline).toLocaleDateString('id-ID', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        WIB
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:self-center shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-[#E9D8E0]/60 dark:border-[#442E3B]">
                  {/* Siswa: Kumpulkan Tugas / Status Pengumpulan button */}
                  {!canManageTasks && (
                    <button
                      type="button"
                      onClick={() => setViewingDetailTask(task)}
                      className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer ${
                        submissions.some((s) => s.taskId === task.id && s.studentId === currentUser.id)
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
                          : 'bg-[#970747] hover:bg-[#7D063B] text-white'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {submissions.some((s) => s.taskId === task.id && s.studentId === currentUser.id)
                        ? 'Lihat Pengumpulan'
                        : 'Kumpulkan Tugas'}
                    </button>
                  )}

                  {/* Guru/Admin: View submissions badge and button */}
                  {canManageTasks && (
                    <button
                      type="button"
                      onClick={() => setViewingDetailTask(task)}
                      className="px-3 py-1.5 rounded-xl bg-[#F7E5ED] hover:bg-[#E9D8E0] text-[#970747] dark:bg-[#351C29] dark:text-[#E2568D] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Lihat Pengumpulan Siswa"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {submissions.filter((s) => s.taskId === task.id).length} Pengumpulan
                      </span>
                    </button>
                  )}

                  <button
                    onClick={() => setViewingDetailTask(task)}
                    className="p-2 rounded-xl text-[#756A73] hover:text-[#970747] dark:hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                    title="Lihat Detail Tugas"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  {/* CRITICAL REQUIREMENT: Edit and Delete buttons MUST NOT be rendered on role Siswa, and Guru only edits/deletes own tasks */}
                  {canModifyTask(task) && (
                    <>
                      <button
                        onClick={() => handleEdit(task)}
                        className="p-2 rounded-xl text-[#756A73] hover:text-[#970747] dark:hover:text-[#970747] hover:bg-[#F7E5ED] dark:hover:bg-[#321C28] transition-colors cursor-pointer"
                        title="Edit Tugas"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(task)}
                        className="p-2 rounded-xl text-[#756A73] hover:text-[#C43D52] dark:hover:text-[#D45468] hover:bg-[#FDECEF] dark:hover:bg-[#381B23] transition-colors cursor-pointer"
                        title="Hapus Tugas"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Pagination Controls */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredTasks.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
          itemName="tugas"
          className="rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] mt-4"
        />
      </div>

      {/* Task Modal (Guru & Admin only) */}
      {canManageTasks && (
        <TaskModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingTask(null);
          }}
          initialData={editingTask}
          onSave={async (data) => {
            if (editingTask) {
              return await updateTask(editingTask.id, data);
            }
            return await addTask(data);
          }}
        />
      )}

      {/* Task Submission / Detail Modal */}
      {viewingDetailTask && (
        <TaskSubmissionModal
          task={viewingDetailTask}
          onClose={() => setViewingDetailTask(null)}
        />
      )}
    </div>
  );
};
