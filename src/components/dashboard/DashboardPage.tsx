import React from 'react';
import {
  CheckSquare,
  Calendar,
  Timer,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  ArrowRight,
  Flame,
} from 'lucide-react';
import { useSchoolHub } from '../../context/SchoolHubContext';
import { StatCard } from '../common/StatCard';
import { AdminDashboard } from '../admin/AdminDashboard';
import { TeacherDashboard } from '../teacher/TeacherDashboard';

export const DashboardPage: React.FC = () => {
  const {
    currentUser,
    isAdminVerified,
    tasks,
    studentPendingTasksCount,
    studentCompletedTasksCount,
    todaySchedules,
    setActivePage,
    toggleTaskStatus,
  } = useSchoolHub();

  // Route to role-specific dashboard automatically (Admin requires backend-verified session)
  if (currentUser.role === 'admin' && isAdminVerified) {
    return <AdminDashboard />;
  }

  if (currentUser.role === 'guru') {
    return <TeacherDashboard />;
  }

  // Dynamic greeting based on current local hour
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat pagi';
    if (hour >= 11 && hour < 15) return 'Selamat siang';
    if (hour >= 15 && hour < 18) return 'Selamat sore';
    return 'Selamat malam';
  };

  // Helper for deadline status
  const getDeadlineInfo = (deadlineStr: string) => {
    const now = new Date().getTime();
    const target = new Date(deadlineStr).getTime();
    const diffHours = (target - now) / (1000 * 3600);

    if (diffHours < 0) {
      return {
        label: 'Terlewat',
        colorClass: 'bg-[#FDECEF] text-[#C43D52] font-bold border border-[#C43D52]/30',
        borderClass: 'border-l-[#C43D52]',
      };
    } else if (diffHours <= 24) {
      return {
        label: `${Math.round(diffHours)} jam lagi`,
        colorClass: 'bg-[#FDECEF] text-[#C43D52] font-bold border border-[#C43D52]/30',
        borderClass: 'border-l-[#C43D52]',
      };
    } else if (diffHours <= 72) {
      const days = Math.ceil(diffHours / 24);
      return {
        label: `${days} hari lagi`,
        colorClass: 'bg-[#FCF6E9] text-[#C58A24] dark:bg-[#362A19] dark:text-[#D99B35] font-bold border border-[#C58A24]/40',
        borderClass: 'border-l-[#C58A24]',
      };
    } else {
      const days = Math.ceil(diffHours / 24);
      return {
        label: `${days} hari lagi`,
        colorClass: 'bg-[#EAF5EF] text-[#39845A] dark:bg-[#1E3326] dark:text-[#4E9A6F] font-medium border border-[#39845A]/30',
        borderClass: 'border-l-[#39845A]',
      };
    }
  };

  // Nearest pending tasks for student
  const nearestTasks = tasks
    .filter((t) => {
      const isDone = (t.completedByStudentIds && t.completedByStudentIds.includes(currentUser.id)) || t.status === 'completed';
      return !isDone;
    })
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 4);

  // Overall task progress percentage
  const totalTasks = tasks.length;
  const progressPercent = totalTasks > 0 ? Math.round((studentCompletedTasksCount / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* 1. Header Greeting Section with Deep Rose Aesthetic */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#970747] via-[#B5175C] to-[#7D063B] p-6 sm:p-8 text-white shadow-xs border border-[#970747]/20">
        <div className="absolute -right-8 -top-8 w-44 h-44 rounded-full bg-white/10 blur-xl pointer-events-none" />
        <div className="absolute right-32 -bottom-12 w-36 h-36 rounded-full bg-white/10 blur-lg pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold border border-white/20">
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              <span>{currentUser.grade || 'XII RPL 1'} &bull; {currentUser.school || 'SMKN 46 Jakarta'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {getGreeting()}, {currentUser.name.split(' ')[0]}! 👋
            </h2>
            <p className="text-sm text-white/90 leading-relaxed">
              Yuk, selesaikan kegiatan belajarmu hari ini. Ada{' '}
              <strong className="text-white underline decoration-white/60 decoration-2">
                {studentPendingTasksCount} tugas
              </strong>{' '}
              yang menunggu untuk kamu tuntaskan!
            </p>
          </div>

          {/* Quick CTA banner button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setActivePage('tugas')}
              className="px-4 py-2.5 rounded-2xl bg-white text-[#970747] hover:bg-[#F7E5ED] text-xs font-bold shadow-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <CheckSquare className="w-4 h-4 text-[#970747]" />
              <span>Lihat Tugas Saya</span>
            </button>
            <button
              onClick={() => setActivePage('pomodoro')}
              className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-md border border-white/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <Timer className="w-4 h-4" />
              <span className="hidden sm:inline">Mulai Pomodoro</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Statistik Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        <StatCard
          title="Tugas Belum Selesai"
          value={studentPendingTasksCount}
          subtitle="Tugas aktif perlu dikerjakan"
          icon={CheckSquare}
          colorScheme="primary"
          badge={studentPendingTasksCount > 0 ? 'Perlu Fokus' : 'Tuntas'}
          onClick={() => setActivePage('tugas')}
        />
        <StatCard
          title="Tugas Selesai"
          value={studentCompletedTasksCount}
          subtitle={`Dari total ${totalTasks} tugas sekolah`}
          icon={CheckCircle2}
          colorScheme="emerald"
          badge={`${progressPercent}%`}
          onClick={() => setActivePage('tugas')}
        />
        <StatCard
          title="Jadwal Hari Ini"
          value={todaySchedules.length}
          subtitle={todaySchedules.length > 0 ? `Kelas pertama: ${todaySchedules[0]?.startTime}` : 'Hari santai'}
          icon={Calendar}
          colorScheme="primary"
          badge="Hari Ini"
          onClick={() => setActivePage('jadwal')}
        />
        <StatCard
          title="Streak Belajar"
          value={`${currentUser.streakDays || 1} Hari`}
          subtitle={`Total ${currentUser.totalStudyHours || 0} jam belajar`}
          icon={Flame}
          colorScheme="amber"
          badge="🔥 Aktif"
          onClick={() => setActivePage('progress')}
        />
      </div>

      {/* 3. Main Content Grid: Jadwal Hari Ini & Tugas Terdekat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Column: Jadwal Hari Ini (5 Cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D]">
                <Calendar className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Jadwal Hari Ini
              </h3>
            </div>
            <button
              onClick={() => setActivePage('jadwal')}
              className="text-xs font-bold text-[#970747] dark:text-[#E2568D] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Lihat Mingguan</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3">
            {todaySchedules.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs font-semibold text-[#756A73] dark:text-[#C5B4BF]">
                  Tidak ada jadwal kelas untuk hari ini!
                </p>
                <p className="text-[11px] text-[#A4939E]">
                  Manfaatkan waktu luang untuk mengulang materi atau istirahat.
                </p>
              </div>
            ) : (
              <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E9D8E0] dark:before:bg-[#442E3B]">
                {todaySchedules.map((sch, idx) => (
                  <div key={sch.id} className="relative group">
                    <span
                      className={`absolute -left-4 top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white dark:ring-[#251A20] ${
                        idx === 0 ? 'bg-[#970747] animate-pulse' : 'bg-[#E9D8E0] dark:bg-[#442E3B]'
                      }`}
                    />
                    <div className="p-3 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747]/70 transition-colors">
                      <div className="flex items-center justify-between text-[11px] text-[#756A73] dark:text-[#C5B4BF] mb-1">
                        <span className="font-mono font-bold text-[#970747] dark:text-[#E2568D]">
                          {sch.startTime} - {sch.endTime} WIB
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#F7E5ED] dark:bg-[#251A20] text-[#970747] dark:text-[#FCF6F9] font-semibold border border-[#E9D8E0] dark:border-[#442E3B]">
                          {sch.room}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9]">
                        {sch.subject}
                      </p>
                      <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] mt-0.5">
                        Guru: {sch.teacher}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setActivePage('jadwal')}
              className="w-full py-2.5 mt-2 rounded-2xl bg-[#F7E5ED]/50 hover:bg-[#F7E5ED] dark:bg-[#181115] dark:hover:bg-[#321C28] text-[#970747] dark:text-[#FCF6F9] text-xs font-bold border border-[#E9D8E0] dark:border-[#442E3B] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Buka Kalender Jadwal Lengkap</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Column: Tugas Terdekat & Progress Belajar (7 Cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#F7E5ED] dark:bg-[#321C28] text-[#970747] dark:text-[#E2568D]">
                <CheckSquare className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-[#29212A] dark:text-[#FCF6F9]">
                Tugas & PR Terdekat
              </h3>
            </div>
            <button
              onClick={() => setActivePage('tugas')}
              className="text-xs font-bold text-[#970747] dark:text-[#E2568D] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Kelola Semua Tugas</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3">
            {nearestTasks.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-[#39845A] mx-auto" />
                <p className="text-sm font-bold text-[#29212A] dark:text-[#FCF6F9]">
                  Semua Tugas Selesai! 🎉
                </p>
                <p className="text-xs text-[#756A73] dark:text-[#C5B4BF] max-w-sm mx-auto">
                  Kamu tidak memiliki tanggungan tugas saat ini. Kerja bagus!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {nearestTasks.map((task) => {
                  const deadlineInfo = getDeadlineInfo(task.deadline);
                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-2xl bg-white dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] flex items-start gap-3 transition-all hover:bg-[#F7E5ED]/30 dark:hover:bg-[#321C28]/40 ${deadlineInfo.borderClass} border-l-4`}
                    >
                      {/* Checkbox to mark complete */}
                      <button
                        type="button"
                        onClick={() => toggleTaskStatus(task.id)}
                        className="mt-0.5 w-5 h-5 rounded-lg border-2 border-[#E9D8E0] dark:border-[#442E3B] hover:border-[#970747] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                        title="Tandai Selesai"
                      >
                        {task.status === 'completed' && (
                          <div className="w-3 h-3 bg-[#970747] rounded-xs" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-[#970747] dark:text-[#E2568D] uppercase tracking-wider">
                            {task.subject}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${deadlineInfo.colorClass}`}>
                            {deadlineInfo.label}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] mt-0.5 line-clamp-1">
                          {task.title}
                        </h4>
                        <p className="text-[11px] text-[#756A73] dark:text-[#C5B4BF] line-clamp-1 mt-0.5">
                          {task.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section: Progress Belajar Siswa Realtime Widget with Deep Rose Bar */}
          <div className="p-5 rounded-3xl bg-white dark:bg-[#251A20] border border-[#E9D8E0] dark:border-[#442E3B] shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#39845A]" />
                <h4 className="text-xs font-bold text-[#29212A] dark:text-[#FCF6F9] uppercase tracking-wider">
                  Progress Belajar Siswa
                </h4>
              </div>
              <span className="text-xs font-extrabold text-[#970747] dark:text-[#E2568D]">
                {progressPercent}% Tuntas
              </span>
            </div>

            <div className="w-full h-3 bg-[#F7E5ED]/50 dark:bg-[#181115] border border-[#E9D8E0] dark:border-[#442E3B] rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-[#970747] to-[#B5175C] rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#756A73] dark:text-[#C5B4BF] pt-1">
              <span>{studentCompletedTasksCount} dari {totalTasks} tugas selesai</span>
              <button
                onClick={() => setActivePage('progress')}
                className="text-[#970747] dark:text-[#E2568D] hover:underline font-semibold"
              >
                Lihat Statistik Realtime &rarr;
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
