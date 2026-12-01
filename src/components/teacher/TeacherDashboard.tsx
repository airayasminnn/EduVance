import React, { useState } from 'react';
import {
  Briefcase,
  X,
  Users,
  CheckSquare,
  Clock,
  Plus,
  Edit2,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Search,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { StatCard } from '../common/StatCard';
import { Pagination } from '../common/Pagination';
import { Task } from '../../types';
import { TaskModal } from '../tasks/TaskModal';

export const TeacherDashboard: React.FC = () => {
  const {
    currentUser,
    activePage,
    setActivePage,
    tasks,
    accounts,
    activityLogs,
    addTask,
    updateTask,
    deleteTask,
    deleteMultipleTasks,
    requestConfirm,
    totalSiswaCount,
  } = useSchoolHub();

  const [activeTab, setActiveTab] = useState<'overview' | 'tugas' | 'siswa'>('overview');
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [viewingTaskDetail, setViewingTaskDetail] = useState<Task | null>(null);
  const [taskSearch, setTaskSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState(10);
  const [studentPage, setStudentPage] = useState(1);
  const [studentPageSize, setStudentPageSize] = useState(10);

  const handleTaskSearchChange = (query: string) => {
    setTaskSearch(query);
    setTaskPage(1);
    setSelectedTaskIds([]);
  };

  const handleToggleSelectTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllTasks = (currentPageTasks: Task[]) => {
    const selectable = currentPageTasks.map((t) => t.id);
    const allSelected = selectable.length > 0 && selectable.every((id) => selectedTaskIds.includes(id));
    if (allSelected) {
      setSelectedTaskIds((prev) => prev.filter((id) => !selectable.includes(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...selectable])));
    }
  };

  const handleMultideleteTasks = () => {
    if (selectedTaskIds.length === 0) return;
    requestConfirm({
      title: 'Hapus Banyak Tugas Pelajaran',
      message: `Apakah Anda yakin ingin menghapus ${selectedTaskIds.length} tugas yang dipilih? Data tugas dan rekap pengerjaan siswa akan dihapus secara permanen.`,
      confirmLabel: `Ya, Hapus (${selectedTaskIds.length} Tugas)`,
      isDestructive: true,
      onConfirm: () => {
        deleteMultipleTasks(selectedTaskIds);
        setSelectedTaskIds([]);
      },
    });
  };

  // Sync with activePage
  React.useEffect(() => {
    if (activePage === 'data-siswa') {
      setActiveTab('siswa');
    } else if (activePage === 'manajemen-tugas') {
      setActiveTab('tugas');
    } else if (activePage === 'dashboard') {
      setActiveTab('overview');
    }
  }, [activePage]);

  const handleTabChange = (tab: 'overview' | 'tugas' | 'siswa') => {
    setActiveTab(tab);
    setTaskPage(1);
    setStudentPage(1);
    setSelectedTaskIds([]);
    if (tab === 'siswa') setActivePage('data-siswa');
    else if (tab === 'tugas') setActivePage('manajemen-tugas');
    else if (tab === 'overview') setActivePage('dashboard');
  };

  const activeTasks = tasks.filter((t) => t.status === 'pending');
  const completedTasks = tasks.filter((t) => t.status === 'completed');

  // Near deadline (< 48 hours)
  const nearDeadlineTasks = tasks.filter((t) => {
    if (t.status === 'completed') return false;
    const diffHours = (new Date(t.deadline).getTime() - Date.now()) / (1000 * 3600);
    return diffHours > 0 && diffHours <= 48;
  });

  const querySiswa = studentSearch.toLowerCase().trim();
  const studentsList = accounts.filter(
    (a) =>
      a.role === 'siswa' &&
      (!querySiswa ||
        a.name.toLowerCase().includes(querySiswa) ||
        a.email.toLowerCase().includes(querySiswa) ||
        (a.grade && a.grade.toLowerCase().includes(querySiswa)) ||
        (a.nisn && a.nisn.toLowerCase().includes(querySiswa)))
  );

  const queryTask = taskSearch.toLowerCase().trim();
  const filteredTasks = tasks.filter(
    (t) =>
      !queryTask ||
      t.title.toLowerCase().includes(queryTask) ||
      t.subject.toLowerCase().includes(queryTask) ||
      t.description.toLowerCase().includes(queryTask)
  );

  const totalTaskPages = Math.ceil(filteredTasks.length / taskPageSize) || 1;
  const paginatedTasks = filteredTasks.slice(
    (taskPage - 1) * taskPageSize,
    taskPage * taskPageSize
  );

  const totalStudentPages = Math.ceil(studentsList.length / studentPageSize) || 1;
  const paginatedStudents = studentsList.slice(
    (studentPage - 1) * studentPageSize,
    studentPage * studentPageSize
  );

  const handleEdit = (task: Task) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleDelete = (task: Task) => {
    requestConfirm({
      title: 'Hapus Tugas Pelajaran?',
      message: `Apakah Anda yakin ingin menghapus tugas "${task.title}"? Seluruh data pengerjaan siswa akan terhapus.`,
      confirmLabel: 'Hapus Tugas',
      isDestructive: true,
      onConfirm: () => deleteTask(task.id),
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Header Banner: Deep Rose Aesthetic */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#970747] via-[#B5175C] to-[#7D063B] p-6 sm:p-8 text-white shadow-xs border border-[#970747]/20">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold border border-white/20">
              <Briefcase className="w-3.5 h-3.5 text-white" />
              <span>Portal Guru Pengajar &bull; {currentUser.subjectTaught || 'Akademik'} &bull; {currentUser.school || 'SMKN 46 Jakarta'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Dashboard Guru
            </h2>
            <p className="text-sm text-white/90 leading-relaxed">
              Selamat datang, <strong>{currentUser.name}</strong>. Anda dapat membuat tugas baru, memantau pengumpulan siswa, dan mengelola materi kurikulum.
            </p>
          </div>

          <button
            onClick={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl bg-white text-[#970747] hover:bg-[#F7E5ED] text-xs font-bold shadow-xs flex items-center gap-2 transition-all active:scale-95 self-start md:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Tugas Baru</span>
          </button>
        </div>
      </div>

      {/* Top Stat Cards for Teacher */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <StatCard
          title="Total Siswa Bimbingan"
          value={`${totalSiswaCount} Siswa`}
          subtitle="Siswa di seluruh kelas binaan"
          icon={Users}
          colorScheme="primary"
          onClick={() => handleTabChange('siswa')}
        />
        <StatCard
          title="Tugas Diterbitkan"
          value={`${tasks.length} Tugas`}
          subtitle={`${activeTasks.length} aktif &bull; ${completedTasks.length} selesai`}
          icon={CheckSquare}
          colorScheme="primary"
          onClick={() => handleTabChange('tugas')}
        />
        <StatCard
          title="Mendekati Deadline"
          value={`${nearDeadlineTasks.length} Tugas`}
          subtitle="Tenggat waktu dalam < 48 jam"
          icon={Clock}
          colorScheme="rose"
          badge={nearDeadlineTasks.length > 0 ? 'Perlu Dipantau' : 'Aman'}
          onClick={() => handleTabChange('tugas')}
        />
        <StatCard
          title="Tugas Selesai Total"
          value={`${completedTasks.length} Tuntas`}
          subtitle="Siswa telah menyelesaikan"
          icon={CheckCircle2}
          colorScheme="emerald"
          badge={`${tasks.length > 0 ? Math.round((completedTasks.length / tasks.length) * 100) : 0}%`}
          onClick={() => handleTabChange('tugas')}
        />
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
        <button
          onClick={() => handleTabChange('overview')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
            activeTab === 'overview'
              ? 'bg-[#970747] text-white border-[#970747] shadow-xs'
              : 'bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED]/50'
          }`}
        >
          <span>Ringkasan & Aktivitas Siswa</span>
        </button>
        <button
          onClick={() => handleTabChange('tugas')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
            activeTab === 'tugas'
              ? 'bg-[#970747] text-white border-[#970747] shadow-xs'
              : 'bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED]/50'
          }`}
        >
          <span>Manajemen Tugas & PR ({tasks.length})</span>
        </button>
        <button
          onClick={() => handleTabChange('siswa')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border ${
            activeTab === 'siswa'
              ? 'bg-[#970747] text-white border-[#970747] shadow-xs'
              : 'bg-white dark:bg-[#251A20] text-[#756A73] dark:text-[#C5B4BF] border-[#E9D8E0] dark:border-[#442E3B] hover:bg-[#F7E5ED]/50'
          }`}
        >
          <span>Data Siswa ({studentsList.length})</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Aktivitas Siswa Terbaru (7 Cols) */}
          <div className="lg:col-span-7 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
            <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#970747] dark:text-[#E2568D]" />
              <span>Aktivitas Siswa Terkini</span>
            </h3>

            <div className="divide-y divide-[#E9D8E0] dark:divide-[#442E3B] space-y-2">
              {activityLogs
                .filter((l) => l.userRole === 'siswa' || l.type === 'task')
                .slice(0, 8)
                .map((log) => (
                  <div key={log.id} className="pt-2.5 first:pt-0 flex items-start gap-3">
                    <span className="w-2 h-2 rounded-full bg-[#970747] dark:bg-[#E2568D] mt-2 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#29212A] dark:text-[#FCF6F9]">
                        <strong className="text-[#29212A] dark:text-white font-bold">{log.userName}</strong> &bull; {log.action}
                      </p>
                      <span className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">{log.timestamp}</span>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Tugas yang Mendekati Deadline (5 Cols) */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#C43D52]" />
                <span>Deadline Terdekat (&lt; 48 Jam)</span>
              </h3>
              <span className="text-xs text-[#C43D52] font-bold">{nearDeadlineTasks.length} Tugas</span>
            </div>

            <div className="space-y-2.5">
              {nearDeadlineTasks.length === 0 ? (
                <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] py-6 text-center italic">
                  Tidak ada tugas mendesak saat ini.
                </p>
              ) : (
                nearDeadlineTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-2xl bg-[#FDECEF] dark:bg-[#381B23] border border-[#F8D2D9] dark:border-[#522530] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#C43D52]">{t.subject}</span>
                      <span className="font-mono text-[#C43D52] font-bold">
                        {new Date(t.deadline).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] line-clamp-1">{t.title}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MANAJEMEN TUGAS */}
      {activeTab === 'tugas' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={taskSearch}
                onChange={(e) => handleTaskSearchChange(e.target.value)}
                placeholder="Cari tugas berdasarkan judul atau mapel..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
              />
              {taskSearch && (
                <button
                  type="button"
                  onClick={() => handleTaskSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => {
                setEditingTask(null);
                setIsTaskModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-xs active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Tugas Baru</span>
            </button>
          </div>

          {/* Multidelete Action Bar for Teacher */}
          {selectedTaskIds.length > 0 && (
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

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FDF9FB] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Pilih Semua Tugas"
                      checked={
                        paginatedTasks.length > 0 &&
                        paginatedTasks.every((t) => selectedTaskIds.includes(t.id))
                      }
                      onChange={() => handleSelectAllTasks(paginatedTasks)}
                      className="w-4 h-4 rounded text-[#970747] focus:ring-[#970747] border-[#E9D8E0] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Judul Tugas</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4">Deadline Pengumpulan</th>
                  <th className="py-3 px-4">Prioritas</th>
                  <th className="py-3 px-4">Siswa Mengumpulkan</th>
                  <th className="py-3 px-4 text-right">Aksi Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0] dark:divide-[#442E3B]">
                {paginatedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <CheckSquare className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {taskSearch ? `Tidak ditemukan tugas yang cocok dengan "${taskSearch}"` : 'Belum ada tugas dibuat.'}
                      </p>
                      {taskSearch && (
                        <button
                          type="button"
                          onClick={() => handleTaskSearchChange('')}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedTasks.map((task) => {
                    const completedCount = (task.completedByStudentIds || []).length;
                    const isSelected = selectedTaskIds.includes(task.id);
                    return (
                      <tr
                        key={task.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-[#F7E5ED]/80 dark:bg-[#321C28]/80'
                            : 'hover:bg-[#F7E5ED]/30 dark:hover:bg-[#181115]/50'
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
                        <td className="py-3.5 px-4 font-semibold text-[#970747] dark:text-[#E2568D]">
                          {task.subject}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[#756A73] dark:text-[#C5B4BF]">
                          {new Date(task.deadline).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          WIB
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              task.priority === 'high'
                                ? 'bg-[#FDECEF] text-[#C43D52]'
                                : task.priority === 'medium'
                                ? 'bg-[#FCF6E9] text-[#C58A24]'
                                : 'bg-[#F7E5ED] text-[#970747]'
                            }`}
                          >
                            {task.priority}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-[#39845A] dark:text-[#4E9A6F] bg-[#EAF5EF] dark:bg-[#1E3326] px-2 py-0.5 rounded-lg border border-[#39845A]/30">
                            {completedCount} / {accounts.filter((a) => a.role === 'siswa').length} Siswa
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1">
                          <button
                            onClick={() => setViewingTaskDetail(task)}
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#29212A] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#181115] transition-colors cursor-pointer"
                            title="Lihat Detail Tugas"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(task)}
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#970747] hover:bg-[#F7E5ED]/50 dark:hover:bg-[#181115] transition-colors cursor-pointer"
                            title="Edit Tugas"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(task)}
                            className="p-1.5 rounded-lg text-[#756A73] hover:text-[#C43D52] hover:bg-[#FDECEF] transition-colors cursor-pointer"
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

      {/* TAB 3: DATA SISWA KELAS */}
      {activeTab === 'siswa' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#756A73] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setStudentPage(1);
                }}
                placeholder="Cari siswa berdasarkan nama, kelas, NISN..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] text-xs text-[#29212A] dark:text-[#FCF6F9] focus:outline-hidden focus:border-[#970747]"
              />
              {studentSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentSearch('');
                    setStudentPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#756A73] hover:text-[#29212A] dark:hover:text-[#FCF6F9] cursor-pointer"
                  title="Hapus pencarian"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <span className="text-xs font-bold text-[#756A73] dark:text-[#C5B4BF]">
              Total {studentsList.length} Siswa Terdaftar
            </span>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-[#E9D8E0] dark:border-[#442E3B] bg-white dark:bg-[#251A20] shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FDF9FB] dark:bg-[#181115] text-[#756A73] dark:text-[#C5B4BF] border-b border-[#E9D8E0] dark:border-[#442E3B] uppercase font-mono text-[10px]">
                <tr>
                  <th className="py-3 px-4">Nama Siswa</th>
                  <th className="py-3 px-4">Kelas & Jurusan</th>
                  <th className="py-3 px-4">NISN</th>
                  <th className="py-3 px-4">Ketuntasan Tugas</th>
                  <th className="py-3 px-4">Total Jam Belajar</th>
                  <th className="py-3 px-4">Streak Belajar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9D8E0] dark:divide-[#442E3B]">
                {paginatedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#756A73] dark:text-[#C5B4BF]">
                      <Users className="w-8 h-8 text-[#E9D8E0] dark:text-[#442E3B] mx-auto mb-2" />
                      <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {studentSearch ? `Tidak ditemukan siswa yang cocok dengan "${studentSearch}"` : 'Belum ada siswa terdaftar.'}
                      </p>
                      {studentSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setStudentSearch('');
                            setStudentPage(1);
                          }}
                          className="mt-2 text-xs font-bold text-[#970747] hover:underline cursor-pointer"
                        >
                          Reset Pencarian
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedStudents.map((siswa) => (
                    <tr key={siswa.id} className="hover:bg-[#F7E5ED]/30 dark:hover:bg-[#181115]/50">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img src={siswa.avatar} alt={siswa.name} className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#E9D8E0]" />
                          <div>
                            <p className="font-bold text-[#29212A] dark:text-[#FCF6F9]">{siswa.name}</p>
                            <p className="text-[10px] text-[#756A73] dark:text-[#C5B4BF]">{siswa.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#29212A] dark:text-[#FCF6F9]">
                        {siswa.grade} &bull; {siswa.major}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#756A73] dark:text-[#C5B4BF]">{siswa.nisn || '-'}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#4E9A6F] border border-[#39845A]/30">
                          {siswa.completedTasksCount || 0} Tugas Selesai
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#970747] dark:text-[#E2568D] font-mono">
                        {siswa.totalStudyHours || 0} Jam
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#C58A24]">
                        🔥 {siswa.streakDays || 0} Hari
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Pagination for Siswa */}
            <Pagination
              currentPage={studentPage}
              totalPages={totalStudentPages}
              totalItems={studentsList.length}
              pageSize={studentPageSize}
              onPageChange={setStudentPage}
              onPageSizeChange={(size) => {
                setStudentPageSize(size);
                setStudentPage(1);
              }}
              itemName="siswa"
            />
          </div>
        </div>
      )}

      {/* Task Modal for Guru */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        initialData={editingTask}
        onSave={(data) => {
          if (editingTask) {
            updateTask(editingTask.id, data);
          } else {
            addTask(data);
          }
        }}
      />

      {/* Task Detail Modal */}
      {viewingTaskDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#251A20] rounded-3xl max-w-lg w-full shadow-2xl border border-[#E9D8E0] dark:border-[#442E3B] p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E9D8E0] dark:border-[#442E3B]">
              <span className="text-[11px] font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider">
                {viewingTaskDetail.subject}
              </span>
              <button onClick={() => setViewingTaskDetail(null)} className="text-[#756A73] hover:text-[#29212A] dark:hover:text-white cursor-pointer text-lg font-bold">
                &times;
              </button>
            </div>

            <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
              {viewingTaskDetail.title}
            </h3>

            <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] leading-relaxed bg-white dark:bg-[#181115] p-3 rounded-2xl border border-[#E9D8E0] dark:border-[#442E3B]">
              {viewingTaskDetail.description || 'Tidak ada deskripsi rinci.'}
            </p>

            <div className="space-y-1.5 text-xs text-[#756A73] dark:text-[#C5B4BF]">
              <p><strong>Batas Waktu:</strong> {new Date(viewingTaskDetail.deadline).toLocaleString('id-ID')}</p>
              <p><strong>Prioritas:</strong> {viewingTaskDetail.priority.toUpperCase()}</p>
              <p>
                <strong>Siswa yang Sudah Mengumpulkan:</strong>{' '}
                {(viewingTaskDetail.completedByStudentIds || []).length} Siswa
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setViewingTaskDetail(null)}
                className="px-4 py-2 rounded-xl bg-[#970747] hover:bg-[#7D063B] text-white font-bold text-xs cursor-pointer shadow-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
